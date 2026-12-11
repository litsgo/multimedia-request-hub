import { useState, useEffect, useMemo } from 'react';
import { Bell, CheckCircle, Clock, AlertCircle, X, RefreshCw, Trash2, FileText, History, ListTodo, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { useDeleteRequest, useUserRequests } from '@/hooks/useRequests';
import { useMyDeletedRequests } from '@/hooks/useDeletionLogs';
import { supabase } from '@/integrations/supabase/client';
import { getDashboardRole } from '@/lib/dashboard-access';
import { toast } from 'sonner';
import type { RequestWithEmployee } from '@/types';
import { STATUS_LABELS, TASK_TYPE_LABELS } from '@/types';
import type { TaskStatus, TaskType } from '@/types';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import { getCompletionTiming } from '@/lib/completion';
import { getRequestOutputs } from '@/lib/request-outputs';
import {
  deletionLogToHistoryRequest,
  filterHistory,
  finishedAt,
  historyMonths,
  isFinished,
  type HistoryRequest,
} from '@/lib/request-history';
import { RequestMascot } from './RequestMascot';
import { ReqiConfirmDialog } from './ReqiConfirmDialog';

// How far along each status is, for the small progress bar on every request.
const STATUS_PROGRESS: Record<TaskStatus, { percent: number; label: string; barClass: string }> = {
  pending: { percent: 33, label: 'Received', barClass: 'bg-status-pending' },
  in_progress: { percent: 66, label: 'In progress', barClass: 'bg-status-progress' },
  completed: { percent: 100, label: 'Done', barClass: 'bg-status-completed' },
  cancelled: { percent: 100, label: 'Cancelled', barClass: 'bg-status-cancelled' },
};

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}

function getStatusIcon(status: TaskStatus) {
  switch (status) {
    case 'completed':
      return <CheckCircle className="h-4 w-4 text-status-completed" />;
    case 'in_progress':
      return <Clock className="h-4 w-4 text-status-progress" />;
    case 'pending':
      return <AlertCircle className="h-4 w-4 text-status-pending" />;
    case 'cancelled':
      return <X className="h-4 w-4 text-status-cancelled" />;
    default:
      return <AlertCircle className="h-4 w-4 text-muted-foreground" />;
  }
}

function getStatusColor(status: TaskStatus) {
  switch (status) {
    case 'completed':
      return 'bg-status-completed-bg text-status-completed';
    case 'in_progress':
      return 'bg-status-progress-bg text-status-progress';
    case 'pending':
      return 'bg-status-pending-bg text-status-pending';
    case 'cancelled':
      return 'bg-status-cancelled-bg text-status-cancelled';
    default:
      return 'bg-muted text-muted-foreground';
  }
}

interface RequesterSidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

export function RequesterSidebar({ isOpen, onClose }: RequesterSidebarProps) {
  const { data: requests = [], isLoading, error, refetch, isFetching } = useUserRequests();
  const deletedRequests = useMyDeletedRequests(isOpen);
  const deleteRequest = useDeleteRequest();
  const [requestToDelete, setRequestToDelete] = useState<RequestWithEmployee | null>(null);
  // Requesters may delete their own pending requests; the view-and-request account may not
  // (the database enforces the same rule).
  const [canDelete, setCanDelete] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    void supabase.auth.getUser().then(({ data: { user } }) => {
      setCanDelete(Boolean(user) && getDashboardRole(user?.email) === 'requester');
    });
  }, [isOpen]);

  const confirmDelete = async () => {
    if (!requestToDelete) return;
    try {
      await deleteRequest.mutateAsync(requestToDelete.id);
      toast.success(`Request ${requestToDelete.task_id} deleted.`);
      setRequestToDelete(null);
    } catch (deleteError) {
      toast.error(deleteError instanceof Error ? deleteError.message : 'Unable to delete this request.');
      setRequestToDelete(null);
      void refetch();
    }
  };

  // Check for completed requests and create notifications
  const notifications = useMemo(() => {
    const completedRequests = requests.filter(req => req.status === 'completed');
    return completedRequests.map(req =>
      `Your request "${req.task_description.substring(0, 50)}..." has been completed!`
    );
  }, [requests]);

  const counts = useMemo(
    () => ({
      pending: requests.filter((request) => request.status === 'pending').length,
      inProgress: requests.filter((request) => request.status === 'in_progress').length,
      completed: requests.filter((request) => request.status === 'completed').length,
    }),
    [requests],
  );
  const allDone = requests.length > 0 && counts.pending === 0 && counts.inProgress === 0;

  const activeRequests = useMemo(() => requests.filter((request) => !isFinished(request)), [requests]);
  const finishedRequests = useMemo<HistoryRequest[]>(
    () => [...requests.filter(isFinished), ...(deletedRequests.data ?? []).map(deletionLogToHistoryRequest)],
    [requests, deletedRequests.data],
  );
  const deletedCount = finishedRequests.filter((request) => request.deletion).length;
  const cancelledCount = finishedRequests.length - counts.completed - deletedCount;
  const months = useMemo(() => historyMonths(finishedRequests), [finishedRequests]);
  const [tab, setTab] = useState<'active' | 'history'>('active');
  const [historySearch, setHistorySearch] = useState('');
  const [historyMonth, setHistoryMonth] = useState('all');
  const shownHistory = useMemo(
    () => filterHistory(finishedRequests, { search: historySearch, month: historyMonth }),
    [finishedRequests, historySearch, historyMonth],
  );

  // Open on History when nothing is active, so a requester with only finished work sees it.
  useEffect(() => {
    if (isOpen && !isLoading) setTab(activeRequests.length > 0 ? 'active' : 'history');
    // Only when the panel opens or finishes loading, not on every refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, isLoading]);

  // Reqi celebrates for a moment when the panel opens and everything is done.
  const [celebrating, setCelebrating] = useState(false);
  useEffect(() => {
    if (!isOpen || !allDone) return;
    setCelebrating(true);
    const timer = window.setTimeout(() => setCelebrating(false), 2400);
    return () => window.clearTimeout(timer);
  }, [isOpen, allDone]);

  const reqi: { message: string; mood: 'idle' | 'working' | 'celebrate' | 'oops' } = isLoading
    ? { message: 'Let me fetch your requests...', mood: 'working' }
    : error
      ? { message: "Uh oh, I couldn't load your requests. Try again?", mood: 'oops' }
      : requests.length === 0
        ? { message: "No requests yet! Send me one and I'll get the team on it.", mood: 'idle' }
        : allDone
          ? {
              message: `All ${plural(counts.completed, 'request')} done. Great teamwork!`,
              mood: celebrating ? 'celebrate' : 'idle',
            }
          : counts.inProgress > 0
            ? {
                message: `The team is working on ${plural(counts.inProgress, 'request')}${counts.completed ? `, and ${counts.completed} ${counts.completed === 1 ? 'is' : 'are'} done` : ''}!`,
                mood: isFetching ? 'working' : 'idle',
              }
            : {
                message: `${plural(counts.pending, 'request')} received. The team will start soon!`,
                mood: isFetching ? 'working' : 'idle',
              };

  const handleRefresh = () => {
    refetch();
    void deletedRequests.refetch();
  };

  if (!isOpen) return null;

  return (
    <div className="panel-slide-in fixed inset-y-0 right-0 z-50 w-full sm:w-96 max-w-full bg-background border-l shadow-lg">
      <div className="flex flex-col h-full">
        <div className="flex items-center justify-between p-4 border-b">
          <h2 className="text-lg font-semibold">My Requests</h2>
          <div className="flex items-center gap-2">
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={handleRefresh}
              disabled={isFetching}
              title="Refresh requests"
            >
              <RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
            </Button>
            <Button variant="ghost" size="sm" onClick={onClose}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <ScrollArea className="flex-1 p-4">
          <div className="reqi-slide-in mb-4 flex items-center overflow-hidden rounded-xl border border-primary/20 bg-primary/5 p-3" aria-live="polite">
            <RequestMascot svgClassName="w-14" bubbleSide="right" mood={reqi.mood} message={reqi.message} />
          </div>

          {/* Error Display */}
          {error && (
            <Card className="mb-4 border-destructive/30 bg-status-cancelled-bg">
              <CardContent className="pt-4">
                <p className="text-sm text-destructive">
                  Error loading requests: {error.message}
                </p>
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={handleRefresh}
                  className="mt-2"
                >
                  Try Again
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Notifications Section */}
          {notifications.length > 0 && (
            <Card className="mb-4">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Bell className="h-4 w-4" />
                  Notifications ({notifications.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {notifications.map((notification, index) => (
                  <div key={index} className="p-2 rounded border-l-4 border-accent bg-primary/5 text-sm text-foreground">
                    {notification}
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {/* My Requests */}
          {isLoading ? (
            <div className="text-center py-4 text-muted-foreground">
              <RefreshCw className="h-4 w-4 animate-spin mx-auto mb-2" />
              Loading...
            </div>
          ) : requests.length === 0 && finishedRequests.length === 0 ? (
            <div className="text-center py-4 text-muted-foreground">
              <RequestMascot hideBubble svgClassName="mx-auto mb-2 w-16" message="No requests found." />
              <p>No requests found.</p>
              <p className="text-xs mt-2">Create a new request to get started!</p>
              <Button 
                variant="outline" 
                size="sm" 
                onClick={handleRefresh}
                className="mt-3"
              >
                <RefreshCw className="h-3 w-3 mr-1" />
                Refresh
              </Button>
            </div>
          ) : (
            <Tabs value={tab} onValueChange={(value) => setTab(value as 'active' | 'history')}>
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="active" className="gap-1.5">
                  <ListTodo className="h-3.5 w-3.5" />
                  Active ({activeRequests.length})
                </TabsTrigger>
                <TabsTrigger value="history" className="gap-1.5">
                  <History className="h-3.5 w-3.5" />
                  History ({finishedRequests.length})
                </TabsTrigger>
              </TabsList>

              <TabsContent value="active" className="mt-3">
                {activeRequests.length === 0 ? (
                  <div className="py-6 text-center text-sm text-muted-foreground">
                    <RequestMascot hideBubble mood="celebrate" svgClassName="mx-auto mb-2 w-14" message="Nothing active." />
                    <p>Nothing in progress right now.</p>
                    <p className="mt-1 text-xs">Finished requests are in the History tab.</p>
                  </div>
                ) : (
                  <div className="space-y-3 reqi-reveal">
                    {activeRequests.map((request) => (
                      <RequestCard
                        key={request.id}
                        request={request}
                        onDelete={canDelete && request.status === 'pending' ? () => setRequestToDelete(request) : undefined}
                      />
                    ))}
                  </div>
                )}
              </TabsContent>

              <TabsContent value="history" className="mt-3 space-y-3">
                {finishedRequests.length === 0 ? (
                  <div className="py-6 text-center text-sm text-muted-foreground">
                    <RequestMascot hideBubble svgClassName="mx-auto mb-2 w-14" message="No history yet." />
                    <p>No finished requests yet.</p>
                    <p className="mt-1 text-xs">Completed, cancelled and deleted requests will appear here.</p>
                  </div>
                ) : (
                  <>
                    <div className="space-y-2">
                      <div className="relative">
                        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          value={historySearch}
                          onChange={(event) => setHistorySearch(event.target.value)}
                          placeholder="Search ID, description, message..."
                          className="h-9 pl-8 text-sm"
                          aria-label="Search request history"
                        />
                      </div>
                      <Select value={historyMonth} onValueChange={setHistoryMonth}>
                        <SelectTrigger className="h-9 text-sm" aria-label="Filter history by month">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">All months</SelectItem>
                          {months.map((month) => (
                            <SelectItem key={month} value={month}>
                              {format(new Date(`${month}-01T00:00:00`), 'MMMM yyyy')}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <p className="text-xs text-muted-foreground">
                        Showing {shownHistory.length} of {finishedRequests.length} · {counts.completed} completed
                        {cancelledCount > 0 ? `, ${cancelledCount} cancelled` : ''}
                        {deletedCount > 0 ? `, ${deletedCount} deleted` : ''}
                      </p>
                    </div>
                    {shownHistory.length === 0 ? (
                      <div className="py-6 text-center text-sm text-muted-foreground">
                        <RequestMascot hideBubble mood="oops" svgClassName="mx-auto mb-2 w-14" message="No matches." />
                        <p>No requests match your search.</p>
                        <Button
                          variant="link"
                          size="sm"
                          onClick={() => {
                            setHistorySearch('');
                            setHistoryMonth('all');
                          }}
                        >
                          Clear filters
                        </Button>
                      </div>
                    ) : (
                      <div className="space-y-3 reqi-reveal">
                        {shownHistory.map((request) => (
                          <RequestCard key={request.id} request={request} />
                        ))}
                      </div>
                    )}
                  </>
                )}
              </TabsContent>
            </Tabs>
          )}
        </ScrollArea>
      </div>

      <ReqiConfirmDialog
        open={Boolean(requestToDelete)}
        onOpenChange={(open) => {
          if (!open && !deleteRequest.isPending) setRequestToDelete(null);
        }}
        destructive
        pending={deleteRequest.isPending}
        bubble="Are you sure? I'll take it off the team's list."
        title="Delete this request?"
        description={
          requestToDelete
            ? `Your ${TASK_TYPE_LABELS[requestToDelete.task_type as TaskType].toLowerCase()} (${requestToDelete.task_id}), due ${format(new Date(requestToDelete.target_completion_date), 'MMM dd, yyyy')}, will be removed and the multimedia team won't work on it. This can't be undone.`
            : ''
        }
        cancelLabel="Keep it"
        confirmLabel="Yes, delete it"
        pendingLabel="Deleting..."
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}

function RequestCard({ request, onDelete }: { request: HistoryRequest; onDelete?: () => void }) {
  const status = request.status as TaskStatus;
  const finished = isFinished(request);
  const timing = status === 'completed' ? getCompletionTiming(request.completed_at, request.target_completion_date) : null;
  const outputs = getRequestOutputs(request);
  const deletion = request.deletion;

  return (
    <div
      className={cn(
        'rounded-lg border bg-card p-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-card',
        deletion && 'border-dashed bg-muted/30',
      )}
    >
      <div className="flex items-start justify-between mb-2 gap-2">
        <div className="flex min-w-0 items-center gap-2">
          {deletion ? <Trash2 className="h-4 w-4 text-status-cancelled" /> : getStatusIcon(status)}
          <span className="font-medium text-sm truncate">
            {TASK_TYPE_LABELS[request.task_type as TaskType]}
          </span>
        </div>
        <Badge className={cn('shrink-0', deletion ? 'bg-status-cancelled-bg text-status-cancelled' : getStatusColor(status))}>
          {deletion ? 'Deleted' : STATUS_LABELS[status]}
        </Badge>
      </div>
      <p className={cn('text-sm text-muted-foreground mb-2 break-words', !finished && 'line-clamp-2')}>
        {request.task_description}
      </p>
      <div className="text-xs text-muted-foreground">
        Requested: {format(new Date(request.date_requested), 'MMM dd, yyyy')}
      </div>
      <div className="text-xs text-muted-foreground">
        Due: {format(new Date(request.target_completion_date), 'MMM dd, yyyy')}
      </div>
      {request.completed_at ? (
        <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-status-completed">
          Completed: {format(new Date(request.completed_at), 'MMM dd, yyyy h:mm a')}
          {timing ? (
            <span
              className={cn(
                'rounded-full px-1.5 py-0.5 text-[10px] font-semibold',
                timing.onTime ? 'bg-status-completed-bg text-status-completed' : 'bg-status-cancelled-bg text-status-cancelled',
              )}
            >
              {timing.label}
            </span>
          ) : null}
        </div>
      ) : null}
      {deletion ? (
        <div className="text-xs font-medium text-status-cancelled">
          Deleted {deletion.deletedBy === 'you' ? 'by you' : 'by the Multimedia team'} on{' '}
          {format(new Date(deletion.deletedAt), 'MMM dd, yyyy h:mm a')}
          {status !== 'completed' ? ` (was ${STATUS_LABELS[status]?.toLowerCase() ?? status})` : ''}
        </div>
      ) : status === 'cancelled' ? (
        <div className="text-xs font-medium text-status-cancelled">
          Cancelled: {format(new Date(finishedAt(request)), 'MMM dd, yyyy')}
        </div>
      ) : null}
      {finished && request.notes ? (
        <div className="mt-2 text-xs text-muted-foreground">
          <span className="font-semibold text-foreground">Your notes:</span>{' '}
          <span className="whitespace-pre-wrap break-words">{request.notes}</span>
        </div>
      ) : null}
      {request.completion_message ? (
        <div className="mt-2 rounded-md border-l-4 border-accent bg-primary/5 p-2 text-xs text-foreground">
          <span className="font-semibold text-primary">Message from the Multimedia team:</span>
          <p className="mt-0.5 whitespace-pre-wrap break-words">{request.completion_message}</p>
        </div>
      ) : null}
      {outputs.length > 0 ? (
        <div className="mt-2 text-xs text-muted-foreground">
          <p className="font-semibold text-foreground">
            {outputs.length === 1 ? 'File sent to your email:' : `${outputs.length} files sent to your email:`}
          </p>
          <ul className="mt-0.5 space-y-0.5">
            {outputs.map((output) => (
              <li key={output.path} className="flex items-center gap-1.5">
                <FileText className="h-3 w-3 shrink-0 text-primary" />
                <span className="truncate" title={output.name}>{output.name}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {request.task_id && (
        <div className="text-xs text-muted-foreground mt-1">
          ID: {request.task_id}
        </div>
      )}
      {onDelete ? (
        <Button
          variant="ghost"
          size="sm"
          className="action-btn action-btn-trash mt-2 h-7 px-2 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
          onClick={onDelete}
        >
          <Trash2 className="mr-1 h-3.5 w-3.5" />
          Delete request
        </Button>
      ) : null}
      {deletion ? null : (
        <div className="mt-2">
          <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
            <div
              className={cn('progress-fill h-full rounded-full', STATUS_PROGRESS[status].barClass)}
              style={{ width: `${STATUS_PROGRESS[status].percent}%` }}
            />
          </div>
          <p className="mt-1 text-[11px] font-medium text-muted-foreground">
            {STATUS_PROGRESS[status].label}
          </p>
        </div>
      )}
    </div>
  );
}
