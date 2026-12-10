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
