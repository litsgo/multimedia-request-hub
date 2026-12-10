import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Employee } from '@/types';

export function useEmployees() {
  return useQuery({
    queryKey: ['employees'],
    refetchOnMount: 'always',
    queryFn: async (): Promise<Employee[]> => {
      const { data, error } = await supabase
        .from('employees')
        .select('*')
        .order('full_name');

      if (error) throw error;
      return data || [];
    },
  });
}

export function useCreateEmployee() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      employee_id: string;
      full_name: string;
      branch: string;
      email?: string;
    }) => {
      const { data: result, error } = await supabase
        .from('employees')
        .insert({
          employee_id: data.employee_id,
          full_name: data.full_name,
          branch: data.branch,
          email: data.email || null,
        })
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['employees'] });
    },
  });
}

export function useUpdateEmployee() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (employee: {
      id: string;
      employee_id: string;
      full_name: string;
      branch: string;
      email?: string | null;
    }) => {
      const { data, error } = await supabase
        .from('employees')
        .update({
          employee_id: employee.employee_id,
          full_name: employee.full_name,
          branch: employee.branch,
          email: employee.email ?? null,
        })
        .eq('id', employee.id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['employees'] });
      queryClient.invalidateQueries({ queryKey: ['requests'] });
    },
  });
}

export function useDeleteEmployee() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase.functions.invoke<{ success: boolean }>(
        'delete-requester-account',
        { body: { employeeId: id } },
      );

      if (error) {
        if ('context' in error && error.context instanceof Response) {
          const errorBody = await error.context.json().catch(() => null);
          if (typeof errorBody?.error === 'string') {
            throw new Error(errorBody.error);
          }
        }
        if ('context' in error && error.context instanceof Error) {
          throw new Error(
            `Could not reach the account deletion function: ${error.context.message}. Confirm delete-requester-account is deployed to this Supabase project.`,
          );
        }
        throw error;
      }

      if (!data?.success) throw new Error('The requester account could not be deleted.');
      return id;
    },
    onMutate: async (id: string) => {
      await queryClient.cancelQueries({ queryKey: ['employees'] });

      const previousEmployees = queryClient.getQueryData<Employee[]>(['employees']);
      if (previousEmployees) {
        queryClient.setQueryData<Employee[]>(['employees'], previousEmployees.filter((employee) => employee.id !== id));
      }

      return { previousEmployees };
    },
    onError: (_error, _id, context) => {
      if (context?.previousEmployees) {
        queryClient.setQueryData(['employees'], context.previousEmployees);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['employees'] });
      queryClient.invalidateQueries({ queryKey: ['requests'] });
      queryClient.invalidateQueries({ queryKey: ['request-deletion-logs'] });
    },
  });
}

export function useFindOrCreateEmployee() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      employee_id: string;
      full_name: string;
      branch: string;
      email?: string;
    }): Promise<Employee> => {
      // First, try to find existing employee
      const { data: existing } = await supabase
        .from('employees')
        .select('*')
        .eq('employee_id', data.employee_id)
        .single();

      if (existing) {
        // Update email if provided and different
        if (data.email && existing.email !== data.email) {
          const { data: updated, error: updateError } = await supabase
            .from('employees')
            .update({ email: data.email })
            .eq('employee_id', data.employee_id)
            .select()
            .single();
          if (updateError) throw updateError;
          return updated;
        }
        return existing;
      }

      // Create new employee if not found
      const { data: result, error } = await supabase
        .from('employees')
        .insert({
          employee_id: data.employee_id,
          full_name: data.full_name,
          branch: data.branch,
          email: data.email || null,
        })
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['employees'] });
    },
  });
}
