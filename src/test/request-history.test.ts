import { describe, expect, it } from 'vitest';
import { deletionLogToHistoryRequest, filterHistory, finishedAt, historyMonths, isFinished } from '@/lib/request-history';
import type { RequestDeletionLog } from '@/hooks/useDeletionLogs';
import type { RequestWithEmployee } from '@/types';

function makeRequest(overrides: Partial<RequestWithEmployee>): RequestWithEmployee {
  return {
    id: 'id',
    task_id: 'REQ-2026-0001',
    employee_id: 'e1',
    task_type: 'poster_layout',
    task_description: 'Poster for the general assembly',
    date_requested: '2026-11-01T08:00:00Z',
    target_completion_date: '2026-11-10',
    status: 'completed',
    notes: null,
    completion_output_path: null,
    completion_output_name: null,
    completion_outputs: null,
    completion_message: null,
    completed_at: '2026-11-09T08:00:00Z',
    facebook_post_image_url: null,
    dimension: null,
    created_at: '2026-11-01T08:00:00Z',
    updated_at: '2026-11-09T08:00:00Z',
    employee: {} as RequestWithEmployee['employee'],
    ...overrides,
  };
}

describe('request history', () => {
  const poster = makeRequest({ id: 'a', task_id: 'REQ-2026-0001' });
  const tarp = makeRequest({
    id: 'b',
    task_id: 'REQ-2026-0002',
    task_type: 'tarpaulin_design',
    task_description: 'Anniversary tarpaulin',
    completed_at: '2026-12-03T08:00:00Z',
    completion_message: 'Printed copy is at the front desk',
  });
  const cancelled = makeRequest({
    id: 'c',
    task_id: 'REQ-2026-0003',
    status: 'cancelled',
    completed_at: null,
    updated_at: '2026-12-05T08:00:00Z',
  });

  it('treats only completed and cancelled requests as finished', () => {
    expect(isFinished(poster)).toBe(true);
    expect(isFinished(cancelled)).toBe(true);
    expect(isFinished(makeRequest({ status: 'pending' }))).toBe(false);
    expect(isFinished(makeRequest({ status: 'in_progress' }))).toBe(false);
  });

  it('lists months newest first, using the last update for cancelled requests', () => {
    expect(historyMonths([poster, tarp, cancelled])).toEqual(['2026-12', '2026-11']);
  });

  it('sorts the most recently finished first', () => {
    expect(filterHistory([poster, tarp, cancelled], { search: '', month: 'all' }).map((r) => r.id)).toEqual(['c', 'b', 'a']);
  });

  it('filters by month', () => {
    expect(filterHistory([poster, tarp, cancelled], { search: '', month: '2026-11' }).map((r) => r.id)).toEqual(['a']);
  });

  it('searches the ID, description, admin message and task type', () => {
    const all = [poster, tarp, cancelled];
    expect(filterHistory(all, { search: 'req-2026-0002', month: 'all' }).map((r) => r.id)).toEqual(['b']);
    expect(filterHistory(all, { search: 'front desk', month: 'all' }).map((r) => r.id)).toEqual(['b']);
    expect(filterHistory(all, { search: 'Tarpaulin', month: 'all' }).map((r) => r.id)).toEqual(['b']);
    expect(filterHistory(all, { search: 'assembly', month: 'all' }).map((r) => r.id)).toEqual(['c', 'a']);
  });
});

describe('deleted requests in history', () => {
  const log: RequestDeletionLog = {
    id: 'log1',
    request_id: 'r9',
    task_id: 'REQ-2026-0009',
    task_type: 'poster_layout',
    task_description: 'Poster removed by the admin',
    status_at_deletion: 'pending',
    date_requested: '2026-12-01T08:00:00Z',
    target_completion_date: '2026-12-08T00:00:00Z',
    requester_name: 'Juan',
    requester_employee_id: '2025-322',
    requester_email: 'juan@example.com',
    deleted_by_email: 'multimediabugemco@gmail.com',
    deleted_by_role: 'admin',
    deleted_at: '2026-12-06T08:00:00Z',
    employee_id: 'e1',
    notes: 'A3 size',
    dimension: null,
    completed_at: null,
    completion_message: null,
    completion_outputs: null,
  };

  it('keeps the request details and who deleted it', () => {
    const request = deletionLogToHistoryRequest(log);
    expect(request.task_id).toBe('REQ-2026-0009');
    expect(request.status).toBe('pending');
    expect(request.notes).toBe('A3 size');
    expect(request.deletion).toEqual({ deletedAt: '2026-12-06T08:00:00Z', deletedBy: 'admin' });
  });

  it('counts a deleted pending request as history, dated by its deletion', () => {
    const request = deletionLogToHistoryRequest(log);
    expect(isFinished(request)).toBe(true);
    expect(finishedAt(request)).toBe('2026-12-06T08:00:00Z');
  });

  it('labels requests the requester deleted themselves', () => {
    expect(deletionLogToHistoryRequest({ ...log, deleted_by_role: 'requester' }).deletion?.deletedBy).toBe('you');
  });
});
