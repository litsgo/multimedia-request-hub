import { useState, type ChangeEvent } from 'react';
import { format } from 'date-fns';
import { CheckCircle2, Eye, FileText, Mail, Trash2, X } from 'lucide-react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { StatusBadge } from './StatusBadge';
import { ReqiDeliveryOverlay } from './ReqiDeliveryOverlay';
import { ReqiTaskBriefing } from './ReqiTaskBriefing';
import { ReqiConfirmDialog } from './ReqiConfirmDialog';
import { TaskTypeBadge } from './TaskTypeBadge';
import {
  MAX_COMPLETION_MESSAGE_LENGTH,
  MAX_OUTPUT_FILES,
  MAX_REQUEST_OUTPUT_SIZE_BYTES,
  useCompleteRequest,
  type CompletionProgress,
  useUpdateRequestStatus,
  useDeleteRequest,
  useResendOutputEmail,
} from '@/hooks/useRequests';
import type { RequestWithEmployee, TaskStatus } from '@/types';
import { STATUS_LABELS, TASK_TYPE_LABELS } from '@/types';
import { getCompletionTiming } from '@/lib/completion';
import { getRequestOutputs, taskNeedsOutputFile } from '@/lib/request-outputs';
import { cn } from '@/lib/utils';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';

interface RequestsTableProps {
  requests: RequestWithEmployee[];
  isLoading?: boolean;
  readOnly?: boolean;
}

// Completion date and time for the table, with an on-time / late label against the deadline.
function formatFileSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function describeOutputs(request: RequestWithEmployee) {
  const outputs = getRequestOutputs(request);
  return outputs.length === 1
    ? `a fresh 30-day download link for "${outputs[0].name}"`
    : `fresh 30-day download links for ${outputs.length} files`;
}

function CompletedAtCell({ completedAt, deadline, status }: { completedAt: string | null; deadline: string; status: string }) {
  if (!completedAt) {
    return <span className="text-muted-foreground">{status === 'completed' ? 'Not recorded' : '—'}</span>;
  }
  const timing = getCompletionTiming(completedAt, deadline);
  return (
    <div>
      <p className="font-medium text-foreground">{format(new Date(completedAt), 'MMM d, yyyy')}</p>
      <p className="text-xs text-muted-foreground">{format(new Date(completedAt), 'h:mm a')}</p>
      {timing ? (
        <p className={cn('text-[11px] font-semibold', timing.onTime ? 'text-status-completed' : 'text-status-cancelled')}>
          {timing.label}
        </p>
      ) : null}
    </div>
  );
}

export function RequestsTable({ requests, isLoading, readOnly = false }: RequestsTableProps) {
  const updateStatus = useUpdateRequestStatus();
  const deleteRequest = useDeleteRequest();
  const completeRequest = useCompleteRequest();
  const [selectedRequest, setSelectedRequest] = useState<RequestWithEmployee | null>(null);
  const [deleteRequestId, setDeleteRequestId] = useState<string | null>(null);
  const [completionRequest, setCompletionRequest] = useState<RequestWithEmployee | null>(null);
  const [completionFiles, setCompletionFiles] = useState<File[]>([]);
  const [completionMessage, setCompletionMessage] = useState('');
  const [completionProgress, setCompletionProgress] = useState<CompletionProgress | null>(null);
  const completionNeedsFiles = completionRequest ? taskNeedsOutputFile(completionRequest.task_type) : true;
  const resendOutput = useResendOutputEmail();
  const [resendRequest, setResendRequest] = useState<RequestWithEmployee | null>(null);

  const confirmResend = async () => {
    if (!resendRequest) return;
    try {
      const result = await resendOutput.mutateAsync(resendRequest.id);
      toast.success(`Output for ${resendRequest.task_id} sent again to ${result.recipientEmail}.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to resend the output email.');
    } finally {
      setResendRequest(null);
    }
  };

  const [delivered, setDelivered] = useState<{ recipientEmail: string; taskId: string; fileCount: number } | null>(null);

  const handleStatusChange = async (requestId: string, newStatus: TaskStatus) => {
    const request = requests.find((r) => r.id === requestId);
    if (!request) return;

    if (newStatus === 'completed') {
      setCompletionRequest(request);
      setCompletionFiles([]);
      setCompletionMessage('');
      return;
    }

    try {
      await updateStatus.mutateAsync({ id: requestId, status: newStatus });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to update request status.');
    }
  };

  const handleCompleteRequest = async () => {
    if (!completionRequest || (completionNeedsFiles && completionFiles.length === 0)) return;
    const recipientEmail = completionRequest.employee.email;
    if (!recipientEmail) {
      toast.error('The requester does not have a registered email address.');
      return;
    }

    try {
      const result = await completeRequest.mutateAsync({
        requestId: completionRequest.id,
        files: completionNeedsFiles ? completionFiles : [],
        requiresFiles: completionNeedsFiles,
        message: completionMessage,
        onProgress: setCompletionProgress,
      });
      toast.success(
        completionNeedsFiles
          ? `Output sent to ${result.recipientEmail}.`
          : `${completionRequest.task_id} marked complete. ${result.recipientEmail} was notified.`,
      );
      setDelivered({
        recipientEmail: result.recipientEmail,
        taskId: completionRequest.task_id,
        fileCount: completionNeedsFiles ? completionFiles.length : 0,
      });
      window.setTimeout(() => setDelivered(null), 3200);
      setCompletionRequest(null);
      setCompletionFiles([]);
      setCompletionMessage('');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to complete and email this request.');
    } finally {
      setCompletionProgress(null);
    }
  };

  const handleOutputFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(event.target.files ?? []);
    // Clear the input so the same file can be picked again after removing it.
    event.target.value = '';
    const tooLarge = picked.filter((file) => file.size > MAX_REQUEST_OUTPUT_SIZE_BYTES);
    if (tooLarge.length > 0) {
      toast.error(`Output files must be 1 GB or smaller: ${tooLarge.map((file) => file.name).join(', ')}`);
    }
    setCompletionFiles((current) => {
      const next = [...current];
      for (const file of picked) {
        if (file.size > MAX_REQUEST_OUTPUT_SIZE_BYTES) continue;
        const duplicate = next.some(
          (existing) => existing.name === file.name && existing.size === file.size && existing.lastModified === file.lastModified,
        );
        if (!duplicate) next.push(file);
      }
      if (next.length > MAX_OUTPUT_FILES) {
        toast.error(`You can attach up to ${MAX_OUTPUT_FILES} files.`);
        return next.slice(0, MAX_OUTPUT_FILES);
      }
      return next;
    });
  };

  const removeCompletionFile = (index: number) => {
    setCompletionFiles((current) => current.filter((_, fileIndex) => fileIndex !== index));
  };

  const closeCompletionDialog = () => {
    if (completeRequest.isPending) return;
    setCompletionRequest(null);
    setCompletionFiles([]);
    setCompletionMessage('');
  };

  const handleDeleteConfirm = async () => {
    if (!deleteRequestId) return;

    try {
      await deleteRequest.mutateAsync(deleteRequestId);
      setDeleteRequestId(null);
      window.location.reload();
    } catch (error) {
      console.error(error);
      toast.error(error instanceof Error ? error.message : 'Unable to delete this request.');
    }
  };

  const requestToDelete = requests.find((request) => request.id === deleteRequestId) ?? null;

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[...Array(5)].map((_, i) => (
          <Skeleton key={i} className="h-16 w-full" />
        ))}
      </div>
    );
  }

  if (requests.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <div className="rounded-full bg-secondary p-4 mb-4">
          <svg
            className="h-8 w-8 text-muted-foreground"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
            />
          </svg>
        </div>
        <h3 className="text-lg font-semibold text-foreground">No requests yet</h3>
        <p className="text-sm text-muted-foreground mt-1">
          Create your first request to get started
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border overflow-hidden">
      <Table>
        <TableHeader className="bg-primary/5">
          <TableRow className="bg-muted/50">
            <TableHead className="font-semibold">Task ID</TableHead>
            <TableHead className="font-semibold">Requester</TableHead>
            <TableHead className="font-semibold">Type</TableHead>
            <TableHead className="font-semibold">Description</TableHead>
            <TableHead className="font-semibold">Date Requested</TableHead>
            <TableHead className="font-semibold">Deadline</TableHead>
            <TableHead className="font-semibold">Date Completed</TableHead>
            <TableHead className="font-semibold">Status</TableHead>
            <TableHead className="font-semibold">Action</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {requests.map((request) => (
            <TableRow key={request.id} className="animate-fade-in">
              <TableCell className="font-mono text-sm font-medium">
                {request.task_id}
              </TableCell>
              <TableCell>
                <div>
                  <p className="font-medium text-foreground">{request.employee.full_name}</p>
                  <p className="text-xs text-muted-foreground">{request.employee.branch}</p>
                </div>
              </TableCell>
              <TableCell>
                <TaskTypeBadge type={request.task_type} />
              </TableCell>
              <TableCell className="max-w-[200px]">
                <p className="truncate text-sm" title={request.task_description}>
                  {request.task_description}
                </p>
              </TableCell>
              <TableCell className="text-sm text-muted-foreground">
                {format(new Date(request.date_requested), 'MMM d, yyyy')}
              </TableCell>
              <TableCell className="text-sm text-muted-foreground">
                {format(new Date(request.target_completion_date), 'MMM d, yyyy')}
              </TableCell>
              <TableCell className="whitespace-nowrap text-sm">
                <CompletedAtCell completedAt={request.completed_at} deadline={request.target_completion_date} status={request.status} />
              </TableCell>
              <TableCell>
                {readOnly ? (
                  <StatusBadge status={request.status} />
                ) : (
                  <Select
                    value={request.status}
                    onValueChange={(value) => handleStatusChange(request.id, value as TaskStatus)}
                    disabled={request.status === 'completed'}
                  >
                    <SelectTrigger className="w-[140px] h-8 border-0 p-0 focus:ring-0 bg-transparent hover:opacity-80" disabled={request.status === 'completed'}>
                      <StatusBadge status={request.status} />
                    </SelectTrigger>
                    <SelectContent>
                      {(Object.entries(STATUS_LABELS) as [TaskStatus, string][]).map(([value, label]) => (
                        <SelectItem key={value} value={value}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </TableCell>
              <TableCell>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setSelectedRequest(request)}
                    className="gap-1"
                  >
                    <Eye className="h-4 w-4" />
                    View
                  </Button>
                  {!readOnly ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setDeleteRequestId(request.id)}
                      className="gap-1 text-destructive hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                      Delete
                    </Button>
                  ) : null}
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <Dialog open={!!selectedRequest} onOpenChange={() => setSelectedRequest(null)}>
        <DialogContent className="flex max-h-[90vh] w-[95vw] max-w-3xl flex-col gap-0 overflow-hidden p-0">
          <DialogHeader className="shrink-0 border-b px-4 pb-3 pr-12 pt-5 sm:px-6">
            <DialogTitle className="text-xl font-display sm:text-2xl">Task Details</DialogTitle>
            <DialogDescription>Request ID: {selectedRequest?.task_id}</DialogDescription>
          </DialogHeader>
          {selectedRequest && (
            <div key={selectedRequest.id} className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-4 sm:px-6 reqi-reveal">
              <ReqiTaskBriefing request={selectedRequest} />
              <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2 reqi-reveal">
                {[
                  ['Requester Name', selectedRequest.employee.full_name],
                  ['Employee ID', selectedRequest.employee.employee_id],
                  ['Branch / Department', selectedRequest.employee.branch],
                  ['Email', selectedRequest.employee.email || 'N/A'],
                ].map(([label, value]) => (
                  <div key={label} className="min-w-0">
                    <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</dt>
                    <dd className="mt-0.5 break-words text-base font-medium">{value}</dd>
                  </div>
                ))}
                <div className="min-w-0">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Task Type</dt>
                  <dd className="mt-1"><TaskTypeBadge type={selectedRequest.task_type} /></dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Status</dt>
                  <dd className="mt-1"><StatusBadge status={selectedRequest.status} /></dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Date Requested</dt>
                  <dd className="mt-0.5 text-base font-medium">{format(new Date(selectedRequest.date_requested), 'PPP')}</dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Target Completion Date</dt>
                  <dd className="mt-0.5 text-base font-medium">{format(new Date(selectedRequest.target_completion_date), 'PPP')}</dd>
                </div>
                <div className="min-w-0 sm:col-span-2">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Date Completed</dt>
                  <dd className="mt-0.5 text-base font-medium">
                    {selectedRequest.completed_at ? (
                      <>
                        {format(new Date(selectedRequest.completed_at), "PPP 'at' h:mm a")}
                        {(() => {
                          const timing = getCompletionTiming(selectedRequest.completed_at, selectedRequest.target_completion_date);
                          return timing ? (
                            <span
                              className={cn(
                                'ml-2 rounded-full px-2 py-0.5 text-xs font-semibold',
                                timing.onTime ? 'bg-status-completed-bg text-status-completed' : 'bg-status-cancelled-bg text-status-cancelled',
                              )}
                            >
                              {timing.label}
                            </span>
                          ) : null;
                        })()}
                      </>
                    ) : selectedRequest.status === 'completed' ? (
                      <span className="text-muted-foreground">Completed (time not recorded)</span>
                    ) : (
                      <span className="text-muted-foreground">Not completed yet</span>
                    )}
                  </dd>
                  {!readOnly && selectedRequest.status === 'completed' && getRequestOutputs(selectedRequest).length > 0 ? (
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="action-btn gap-2"
                        onClick={() => setResendRequest(selectedRequest)}
                      >
                        <Mail className="h-4 w-4" />
                        Resend output email
                      </Button>
                      <span className="text-xs text-muted-foreground">
                        {(() => {
                          const outputs = getRequestOutputs(selectedRequest);
                          return `${outputs.length === 1 ? 'Output' : `Outputs (${outputs.length})`}: ${outputs.map((output) => output.name).join(', ')}`;
                        })()}
                      </span>
                    </div>
                  ) : null}
                </div>
              </dl>
              <div className="min-w-0">
                <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Task Description</h3>
                <p className="max-h-56 overflow-y-auto whitespace-pre-wrap break-words rounded-md bg-muted/60 p-3 text-sm text-foreground">{selectedRequest.task_description}</p>
              </div>
              {(selectedRequest.task_type === 'tarpaulin_design' || selectedRequest.task_type === 'poster_layout') && selectedRequest.dimension && (
                <div className="min-w-0">
                  <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Dimension</h3>
                  <p className="break-words rounded-md bg-muted/60 p-3 text-sm text-foreground">{selectedRequest.dimension}</p>
                </div>
              )}
              {selectedRequest.completion_message && (
                <div className="min-w-0">
                  <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Message to Requester</h3>
                  <p className="max-h-40 overflow-y-auto whitespace-pre-wrap break-words rounded-md border-l-4 border-accent bg-primary/5 p-3 text-sm text-foreground">{selectedRequest.completion_message}</p>
                </div>
              )}
              {selectedRequest.notes && (
                <div className="min-w-0">
                  <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Notes</h3>
                  <p className="max-h-40 overflow-y-auto whitespace-pre-wrap break-words rounded-md bg-muted/60 p-3 text-sm text-foreground">{selectedRequest.notes}</p>
                </div>
              )}
              {selectedRequest.task_type === 'social_media_content' && (
                <div className="min-w-0">
                  <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Facebook Post Images</h3>
                  {selectedRequest.facebook_post_image_url ? (
                    (() => {
                      let imageUrls: string[] = [];
                      try {
                        imageUrls = JSON.parse(selectedRequest.facebook_post_image_url);
                      } catch {
                        imageUrls = [selectedRequest.facebook_post_image_url];
                      }
                      return (
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                          {imageUrls.map((url: string, index: number) => (
                            <div key={index} className="min-w-0 space-y-1.5">
                              <img
                                src={url}
                                alt={`Facebook post upload ${index + 1}`}
                                className="aspect-square w-full rounded-md border object-cover"
                              />
                              <Button asChild variant="outline" size="sm" className="w-full">
                                <a href={url} download target="_blank" rel="noreferrer">
                                  Download {index + 1}
                                </a>
                              </Button>
                            </div>
                          ))}
                        </div>
                      );
                    })()
                  ) : (
                    <p className="text-sm text-muted-foreground">No images uploaded.</p>
                  )}
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(completionRequest)}
        onOpenChange={(open) => {
          if (!open) closeCompletionDialog();
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Complete request</DialogTitle>
            <DialogDescription>
              {completionNeedsFiles ? (
                <>
                  Attach the finished output files. Private download links will be emailed to{' '}
                  {completionRequest?.employee.email || 'the requester'} and expire after 30 days.
                </>
              ) : (
                <>
                  Photo/Documentation requests don't need an output file. Reqi will email{' '}
                  {completionRequest?.employee.email || 'the requester'} that the task is complete.
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            {completionNeedsFiles ? (
              <>
                <Input
                  id="request-completion-output"
                  type="file"
                  multiple
                  onChange={handleOutputFileChange}
                  disabled={completeRequest.isPending || completionFiles.length >= MAX_OUTPUT_FILES}
                  aria-label="Attach completed request outputs"
                />
                <p className="text-sm text-muted-foreground">
                  Pick several files at once, or add more one at a time. Up to {MAX_OUTPUT_FILES} files, 1 GB each.
                </p>
                {completionFiles.length > 0 ? (
                  <ul className="max-h-40 space-y-1.5 overflow-y-auto" aria-label="Files to send">
                    {completionFiles.map((file, index) => (
                      <li
                        key={`${file.name}-${file.size}-${file.lastModified}`}
                        className="flex items-center gap-2 rounded-md border bg-muted/40 px-2.5 py-1.5 text-sm"
                      >
                        <FileText className="h-4 w-4 shrink-0 text-primary" />
                        <span className="min-w-0 flex-1 truncate" title={file.name}>{file.name}</span>
                        <span className="shrink-0 text-xs text-muted-foreground">{formatFileSize(file.size)}</span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 shrink-0"
                          onClick={() => removeCompletionFile(index)}
                          disabled={completeRequest.isPending}
                          aria-label={`Remove ${file.name}`}
                        >
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </>
            ) : null}
            <div className="space-y-1.5">
              <Label htmlFor="request-completion-message">Message to the requester (optional)</Label>
              <Textarea
                id="request-completion-message"
                value={completionMessage}
                onChange={(event) => setCompletionMessage(event.target.value)}
                maxLength={MAX_COMPLETION_MESSAGE_LENGTH}
                rows={4}
                placeholder={
                  completionNeedsFiles
                    ? 'e.g. Here is your poster. Let us know if you need any changes.'
                    : 'e.g. The photos from the event are on the shared drive.'
                }
                disabled={completeRequest.isPending}
              />
              <p className="text-right text-xs text-muted-foreground">
                {completionMessage.length}/{MAX_COMPLETION_MESSAGE_LENGTH}
              </p>
            </div>
            {!completionRequest?.employee.email ? (
              <p className="text-sm text-destructive">
                Add a registered email to this requester account before completing the request.
              </p>
            ) : null}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={closeCompletionDialog}
              disabled={completeRequest.isPending}
            >
              Cancel
            </Button>
            <Button
              onClick={handleCompleteRequest}
              disabled={
                (completionNeedsFiles && completionFiles.length === 0) ||
                !completionRequest?.employee.email ||
                completeRequest.isPending
              }
            >
              {!completionNeedsFiles ? (
                completeRequest.isPending ? (
                  'Completing...'
                ) : (
                  <>
                    <CheckCircle2 className="mr-2 h-4 w-4" />
                    Task Complete
                  </>
                )
              ) : completeRequest.isPending
                ? `Sending ${completionFiles.length === 1 ? 'output' : 'outputs'}...`
                : completionFiles.length > 1
                  ? `Complete and send ${completionFiles.length} files`
                  : 'Complete'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {completeRequest.isPending ? (
        <ReqiDeliveryOverlay
          state="sending"
          recipientEmail={completionRequest?.employee.email}
          taskId={completionRequest?.task_id}
          progress={completionProgress}
          fileCount={completionNeedsFiles ? completionFiles.length : 0}
        />
      ) : delivered ? (
        <ReqiDeliveryOverlay
          state="delivered"
          recipientEmail={delivered.recipientEmail}
          taskId={delivered.taskId}
          fileCount={delivered.fileCount}
        />
      ) : null}

      <ReqiConfirmDialog
        open={Boolean(resendRequest)}
        onOpenChange={(open) => {
          if (!open && !resendOutput.isPending) setResendRequest(null);
        }}
        pending={resendOutput.isPending}
        bubble="Want me to send the download link again?"
        title={`Resend the output for ${resendRequest?.task_id ?? 'this request'}?`}
        description={
          resendRequest
            ? `Reqi will email ${describeOutputs(resendRequest)} to ${resendRequest.employee.email ?? 'the requester'}. Ask them to check their Spam and Promotions folders too.`
            : ''
        }
        cancelLabel="Not now"
        confirmLabel="Yes, resend it"
        pendingLabel="Sending..."
        onConfirm={() => void confirmResend()}
      />

      <ReqiConfirmDialog
        open={!!deleteRequestId}
        onOpenChange={(open) => {
          if (!open && !deleteRequest.isPending) setDeleteRequestId(null);
        }}
        destructive
        pending={deleteRequest.isPending}
        bubble="Wait! Are you sure about this one?"
        title={`Delete ${requestToDelete?.task_id ?? 'this request'}?`}
        description={
          requestToDelete
            ? `Reqi will remove ${requestToDelete.employee.full_name}'s ${TASK_TYPE_LABELS[requestToDelete.task_type]?.toLowerCase() ?? 'request'} for good. This can't be undone.`
            : "Reqi will remove this request for good. This can't be undone."
        }
        cancelLabel="Keep it"
        confirmLabel="Yes, delete"
        pendingLabel="Deleting..."
        onConfirm={handleDeleteConfirm}
      />
    </div>
  );
}