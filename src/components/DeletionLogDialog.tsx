import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { Download, History, Search } from 'lucide-react';
import * as XLSX from 'xlsx';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useDeletionLogs, type RequestDeletionLog } from '@/hooks/useDeletionLogs';
import { supabase } from '@/integrations/supabase/client';
import { ADMIN_EMAIL } from '@/lib/dashboard-access';
import { cn } from '@/lib/utils';
import { STATUS_LABELS, TASK_TYPE_LABELS, type TaskStatus, type TaskType } from '@/types';
import { RequestMascot } from './RequestMascot';

const DELETED_BY: Record<string, { label: string; className: string }> = {
  requester: { label: 'Requester', className: 'bg-status-pending-bg text-status-pending' },
  admin: { label: 'Admin', className: 'bg-primary/10 text-primary' },
  system: { label: 'Account deleted', className: 'bg-status-cancelled-bg text-status-cancelled' },
  other: { label: 'Other', className: 'bg-muted text-muted-foreground' },
};

function matches(log: RequestDeletionLog, query: string): boolean {
  return [log.task_id, log.requester_name, log.requester_employee_id, log.requester_email, log.task_description, log.deleted_by_email]
    .some((value) => value?.toLowerCase().includes(query));
}

function formatDate(value: string | null, pattern: string): string {
  return value ? format(new Date(value), pattern) : '';
}

function toExportRow(log: RequestDeletionLog) {
  return {
    'Deleted At': formatDate(log.deleted_at, 'yyyy-MM-dd HH:mm'),
    'Task ID': log.task_id ?? '',
    'Task Type': (log.task_type && TASK_TYPE_LABELS[log.task_type as TaskType]) || log.task_type || '',
    Description: log.task_description ?? '',
    'Status When Deleted': (log.status_at_deletion && STATUS_LABELS[log.status_at_deletion as TaskStatus]) || log.status_at_deletion || '',
    'Date Requested': formatDate(log.date_requested, 'yyyy-MM-dd'),
    'Due Date': formatDate(log.target_completion_date, 'yyyy-MM-dd'),
    'Requester Name': log.requester_name ?? '',
    'Employee ID': log.requester_employee_id ?? '',
    'Requester Email': log.requester_email ?? '',
    'Deleted By': (DELETED_BY[log.deleted_by_role] ?? DELETED_BY.other).label,
    'Deleted By Email': log.deleted_by_email ?? '',
  };
}

// Admin-only history of deleted requests (written by a database trigger on every delete).
export function DeletionLogDialog() {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const { data: logs = [], isLoading, error } = useDeletionLogs();

  const filteredLogs = useMemo(() => {
    const query = search.trim().toLowerCase();
    return query ? logs.filter((log) => matches(log, query)) : logs;
  }, [logs, search]);

  const [isDownloading, setIsDownloading] = useState(false);

  // Downloads exactly the rows on screen (all of them, or the search results) as Excel.
  // The database only returns log rows to the admin; this re-checks the signed-in account too.
  const handleDownload = async () => {
    setIsDownloading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user?.email?.trim().toLowerCase() !== ADMIN_EMAIL.toLowerCase()) {
        toast.error('Only the admin can download the deletion log.');
        return;
      }
      if (filteredLogs.length === 0) {
        toast.warning('There is nothing in the deletion log to download.');
        return;
      }

      const sheet = XLSX.utils.json_to_sheet(filteredLogs.map(toExportRow));
      sheet['!cols'] = [17, 16, 20, 50, 18, 14, 12, 24, 13, 30, 16, 30].map((wch) => ({ wch }));
      if (sheet['!ref']) sheet['!autofilter'] = { ref: sheet['!ref'] };
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, sheet, 'Deletion Log');
      XLSX.writeFile(workbook, `Deletion Log-${format(new Date(), 'yyyy-MM-dd')}.xlsx`);
      toast.success(`Downloaded ${filteredLogs.length} deletion log entr${filteredLogs.length === 1 ? 'y' : 'ies'}.`);
    } finally {
      setIsDownloading(false);
    }
  };

  const byRequesters = logs.filter((log) => log.deleted_by_role === 'requester').length;
  const reqiMessage = isLoading
    ? 'Opening the deletion log...'
    : error
      ? "I couldn't open the log. Make sure you're signed in as the admin."
      : logs.length === 0
        ? 'No requests have been deleted. Everything is still here!'
        : `I've logged ${logs.length} deleted request${logs.length === 1 ? '' : 's'}${byRequesters ? `, ${byRequesters} removed by requesters` : ''}.`;

  return (
    <>
      <Button variant="outline" className="action-btn gap-2" onClick={() => setOpen(true)}>
        <History className="h-4 w-4" />
        Deletion Log
        {logs.length > 0 ? (
          <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-bold text-accent-foreground">{logs.length}</span>
        ) : null}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex max-h-[90vh] w-[95vw] max-w-5xl flex-col gap-0 overflow-hidden p-0">
          <DialogHeader className="shrink-0 border-b px-4 pb-3 pr-12 pt-5 sm:px-6">
            <DialogTitle className="font-display text-xl sm:text-2xl">Deletion Log</DialogTitle>
            <DialogDescription>Every deleted request, who deleted it, and when.</DialogDescription>
          </DialogHeader>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6">
            <div className="reqi-slide-in flex items-center overflow-hidden rounded-xl border border-primary/20 bg-primary/5 px-3 py-2">
              <RequestMascot
                svgClassName="w-14"
                bubbleSide="right"
                mood={isLoading ? 'working' : error ? 'oops' : 'idle'}
                message={reqiMessage}
              />
            </div>

            {logs.length > 0 ? (
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search by task ID, requester, email, or description..."
                    className="pl-9"
                  />
                </div>
                <Button
                  onClick={() => void handleDownload()}
                  disabled={isDownloading || filteredLogs.length === 0}
                  className="action-btn shrink-0 gap-2 bg-accent text-accent-foreground hover:bg-accent/90"
                >
                  <Download className="h-4 w-4" />
                  {isDownloading
                    ? 'Preparing...'
                    : search.trim()
                      ? `Download ${filteredLogs.length} result${filteredLogs.length === 1 ? '' : 's'}`
                      : 'Download Excel'}
                </Button>
              </div>
            ) : null}

            {filteredLogs.length > 0 ? (
              <div className="overflow-x-auto rounded-lg border">
                <table className="w-full min-w-[760px] text-sm">
                  <thead className="bg-primary/5 text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Deleted</th>
                      <th className="px-3 py-2 font-semibold">Request</th>
                      <th className="px-3 py-2 font-semibold">Requester</th>
                      <th className="px-3 py-2 font-semibold">Status then</th>
                      <th className="px-3 py-2 font-semibold">Deleted by</th>
                    </tr>
                  </thead>
                  <tbody className="reqi-reveal">
                    {filteredLogs.map((log) => {
                      const deletedBy = DELETED_BY[log.deleted_by_role] ?? DELETED_BY.other;
                      return (
                        <tr key={log.id} className="border-t align-top">
                          <td className="whitespace-nowrap px-3 py-2">
                            <p className="font-medium">{format(new Date(log.deleted_at), 'MMM d, yyyy')}</p>
                            <p className="text-xs text-muted-foreground">{format(new Date(log.deleted_at), 'h:mm a')}</p>
                          </td>
                          <td className="max-w-xs px-3 py-2">
                            <p className="font-semibold text-primary">{log.task_id || '—'}</p>
                            <p className="text-xs text-muted-foreground">
                              {(log.task_type && TASK_TYPE_LABELS[log.task_type as TaskType]) || log.task_type || 'Request'}
                              {log.target_completion_date ? ` · due ${format(new Date(log.target_completion_date), 'MMM d, yyyy')}` : ''}
                            </p>
                            {log.task_description ? (
                              <p className="mt-1 line-clamp-2 break-words text-xs">{log.task_description}</p>
                            ) : null}
                          </td>
                          <td className="px-3 py-2">
                            <p className="font-medium">{log.requester_name || 'Unknown requester'}</p>
                            <p className="text-xs text-muted-foreground">
                              {[log.requester_employee_id, log.requester_email].filter(Boolean).join(' · ') || '—'}
                            </p>
                          </td>
                          <td className="whitespace-nowrap px-3 py-2">
                            {(log.status_at_deletion && STATUS_LABELS[log.status_at_deletion as TaskStatus]) || log.status_at_deletion || '—'}
                          </td>
                          <td className="px-3 py-2">
                            <Badge variant="outline" className={cn('border-0', deletedBy.className)}>
                              {deletedBy.label}
                            </Badge>
                            {log.deleted_by_email ? (
                              <p className="mt-1 break-all text-xs text-muted-foreground">{log.deleted_by_email}</p>
                            ) : null}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : logs.length > 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No deleted requests match "{search.trim()}".</p>
            ) : null}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
