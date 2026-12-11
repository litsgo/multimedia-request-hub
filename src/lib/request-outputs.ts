import type { Request, TaskType } from '@/types';

// Photo/Documentation requests (stored as video_editing) are completed without an output
// file. Keep in sync with NO_OUTPUT_TASK_TYPES in supabase/functions/_shared/output-email.ts.
export function taskNeedsOutputFile(taskType: TaskType): boolean {
  return taskType !== 'video_editing';
}

export interface RequestOutputFile {
  path: string;
  name: string;
}

// A request's output files, falling back to the single-file columns used before
// completion_outputs existed.
export function getRequestOutputs(
  request: Pick<Request, 'completion_outputs' | 'completion_output_path' | 'completion_output_name'>,
): RequestOutputFile[] {
  if (Array.isArray(request.completion_outputs)) {
    const outputs = request.completion_outputs.filter(
      (item): item is RequestOutputFile => typeof item?.path === 'string' && typeof item?.name === 'string',
    );
    if (outputs.length > 0) return outputs;
  }
  return request.completion_output_path
    ? [{ path: request.completion_output_path, name: request.completion_output_name ?? 'output' }]
    : [];
}
