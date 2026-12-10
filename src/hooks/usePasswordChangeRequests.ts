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
    // Check every minute so new requests show up without reloading the page.
    refetchInterval: 60_000,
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

// Admin: reject a pending request, with an optional reason shown to the requester.
export function useRejectPasswordChangeRequest() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason?: string }) => {
      const { data, error } = await supabase
        .from('password_change_requests')
        .update({
          status: 'rejected',
          resolved_at: new Date().toISOString(),
          rejection_reason: reason?.trim() ? reason.trim().slice(0, 300) : null,
        })
        .eq('id', id)
        .eq('status', 'pending')
        .select('id');

      // Supabase returns plain error objects; wrap them so the admin sees the real reason.
      if (error) throw new Error(error.message);
      // No row back means it was already handled (or this account is not the admin).
      if (!data || data.length === 0) throw new Error('This request was already handled.');
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['password-change-requests'] });
    },
  });
}
