import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Database } from '@/integrations/supabase/types';

export type RequestDeletionLog = Database['public']['Tables']['request_deletion_logs']['Row'];

// Deleted requests, newest first. Only the admin can read this table (enforced by the database).
export function useDeletionLogs(enabled = true) {
  return useQuery({
    queryKey: ['request-deletion-logs'],
    enabled,
    queryFn: async (): Promise<RequestDeletionLog[]> => {
      const { data, error } = await supabase
        .from('request_deletion_logs')
        .select('*')
        .order('deleted_at', { ascending: false })
        .limit(500);

      if (error) throw error;
      return data ?? [];
    },
  });
}

// The signed-in requester's own deleted requests, for the History tab in My Requests.
// Filtered to their employee record here as well as by the database, so the admin (who can
// read every log entry) only ever sees their own.
export function useMyDeletedRequests(enabled = true) {
  return useQuery({
    queryKey: ['my-deleted-requests'],
    enabled,
    queryFn: async (): Promise<RequestDeletionLog[]> => {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!user?.email) return [];

      const { data: employees, error: employeeError } = await supabase
        .from('employees')
        .select('id')
        .ilike('email', user.email);
      if (employeeError) throw employeeError;
      const employeeIds = (employees ?? []).map((employee) => employee.id);
      if (employeeIds.length === 0) return [];

      const { data, error } = await supabase
        .from('request_deletion_logs')
        .select('*')
        .in('employee_id', employeeIds)
        .order('deleted_at', { ascending: false });

      if (error) throw error;
      return data ?? [];
    },
  });
}
