import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Database } from '@/integrations/supabase/types';

export type PasswordChangeRequest = Database['public']['Tables']['password_change_requests']['Row'];

// Admin: requesters waiting for a password change, oldest first (the database only returns
// these rows to the admin).
export function usePendingPasswordChangeRequests(enabled = true) {
  return useQuery({
    queryKey: ['password-change-requests', 'pending'],
    enabled,
    queryFn: async (): Promise<PasswordChangeRequest[]> => {
      const { data, error } = await supabase
        .from('password_change_requests')
        .select('*')
        .eq('status', 'pending')
        .order('requested_at', { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });
}

// Requester: their most recent password change request, if any.
export function useMyPasswordChangeRequest() {
  return useQuery({
    queryKey: ['password-change-requests', 'mine'],
    queryFn: async (): Promise<PasswordChangeRequest | null> => {
      const { data, error } = await supabase
        .from('password_change_requests')
        .select('*')
        .order('requested_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

type RequestPasswordChangeResult = { alreadyPending: boolean; requestedAt?: string; emailSent?: boolean };

// Requester: ask the admin to change their password (records the request and emails the admin).
export function useRequestPasswordChange() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (): Promise<RequestPasswordChangeResult> => {
      const { data, error } = await supabase.functions.invoke<
        { success: boolean } & RequestPasswordChangeResult
      >('request-password-change', { body: {} });

      if (error) {
        if ('context' in error && error.context instanceof Response) {
          const errorBody = await error.context.json().catch(() => null);
          if (typeof errorBody?.error === 'string') throw new Error(errorBody.error);
        }
        if ('context' in error && error.context instanceof Error) {
          throw new Error(
            `Could not reach the password request service: ${error.context.message}. Confirm request-password-change is deployed.`,
          );
        }
        throw error;
      }
      if (!data?.success) throw new Error('Your request could not be sent.');
      return { alreadyPending: data.alreadyPending, requestedAt: data.requestedAt, emailSent: data.emailSent };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['password-change-requests'] });
    },
  });
}
