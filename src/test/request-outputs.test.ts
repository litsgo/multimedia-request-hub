import { describe, expect, it } from 'vitest';
import { getRequestOutputs } from '@/lib/request-outputs';

describe('getRequestOutputs', () => {
  it('returns every file from completion_outputs', () => {
    expect(
      getRequestOutputs({
        completion_outputs: [
          { path: 'r1/a-poster.png', name: 'poster.png' },
          { path: 'r1/b-video.mp4', name: 'video.mp4' },
        ],
        completion_output_path: 'r1/a-poster.png',
        completion_output_name: 'poster.png',
      }),
    ).toEqual([
      { path: 'r1/a-poster.png', name: 'poster.png' },
      { path: 'r1/b-video.mp4', name: 'video.mp4' },
    ]);
  });

  it('falls back to the single-file columns for older requests', () => {
    expect(
      getRequestOutputs({ completion_outputs: null, completion_output_path: 'r1/x.png', completion_output_name: null }),
    ).toEqual([{ path: 'r1/x.png', name: 'output' }]);
  });

  it('returns nothing when no output was uploaded', () => {
    expect(
      getRequestOutputs({ completion_outputs: null, completion_output_path: null, completion_output_name: null }),
    ).toEqual([]);
  });
});
