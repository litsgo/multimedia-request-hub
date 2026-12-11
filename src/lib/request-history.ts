import { format } from 'date-fns';
import { TASK_TYPE_LABELS } from '@/types';
import type { RequestWithEmployee, TaskStatus, TaskType } from '@/types';
import type { RequestDeletionLog } from '@/hooks/useDeletionLogs';

// A request in My Requests. Deleted requests come from the deletion log and keep the
// details they had when they were removed.
export type HistoryRequest = RequestWithEmployee & {
  deletion?: { deletedAt: string; deletedBy: 'you' | 'admin' };
};

export function deletionLogToHistoryRequest(log: RequestDeletionLog): HistoryRequest {
  return {
    id: `deleted-${log.id}`,
    task_id: log.task_id ?? '',
    employee_id: log.employee_id ?? '',
    task_type: (log.task_type ?? 'other') as TaskType,
    task_description: log.task_description ?? '',
    date_requested: log.date_requested ?? log.deleted_at,
    target_completion_date: log.target_completion_date ?? log.deleted_at,
    status: (log.status_at_deletion ?? 'pending') as TaskStatus,
    notes: log.notes,
    completion_output_path: null,
    completion_output_name: null,
    completion_outputs: log.completion_outputs,
    completion_message: log.completion_message,
    completed_at: log.completed_at,
    facebook_post_image_url: null,
    dimension: log.dimension,
    created_at: log.date_requested ?? log.deleted_at,
    updated_at: log.deleted_at,
    employee: {} as RequestWithEmployee['employee'],
    deletion: { deletedAt: log.deleted_at, deletedBy: log.deleted_by_role === 'requester' ? 'you' : 'admin' },
  };
}

// Finished and deleted requests go to the History tab; everything else is still active.
export function isFinished(request: Pick<HistoryRequest, 'status' | 'deletion'>): boolean {
  return Boolean(request.deletion) || request.status === 'completed' || request.status === 'cancelled';
}

// When a finished request ended: when it was deleted, its completion time, or its last
// update for cancelled requests and completions recorded before completed_at existed.
export function finishedAt(request: Pick<HistoryRequest, 'completed_at' | 'updated_at' | 'deletion'>): string {
  return request.deletion?.deletedAt ?? request.completed_at ?? request.updated_at;
}

/** Month keys ("2026-12") that have finished requests, newest first. */
export function historyMonths(requests: HistoryRequest[]): string[] {
  const months = new Set(requests.map((request) => format(new Date(finishedAt(request)), 'yyyy-MM')));
  return [...months].sort().reverse();
}

// Finished requests matching the search text and month ("all" for every month), most
// recently finished first.
export function filterHistory<T extends HistoryRequest>(
  requests: T[],
  { search, month }: { search: string; month: string },
): T[] {
  const query = search.trim().toLowerCase();
  return requests
    .filter((request) => month === 'all' || format(new Date(finishedAt(request)), 'yyyy-MM') === month)
    .filter((request) => {
      if (!query) return true;
      return [
        request.task_id,
        request.task_description,
        request.notes,
        request.completion_message,
        TASK_TYPE_LABELS[request.task_type],
      ].some((value) => value?.toLowerCase().includes(query));
    })
    .sort((a, b) => new Date(finishedAt(b)).getTime() - new Date(finishedAt(a)).getTime());
}
