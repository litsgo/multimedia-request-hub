import type { Request } from '@/types';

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
