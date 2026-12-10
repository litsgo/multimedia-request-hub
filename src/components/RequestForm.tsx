import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm, type FieldErrors } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { format } from 'date-fns';
import { CalendarIcon, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Calendar } from '@/components/ui/calendar';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { cn } from '@/lib/utils';
import { useFindOrCreateEmployee } from '@/hooks/useEmployees';
import { useCreateRequest } from '@/hooks/useRequests';
import { supabase } from '@/integrations/supabase/client';
import { TASK_TYPE_LABELS } from '@/types';
import type { TaskType } from '@/types';
import { toast } from 'sonner';
import { EMPLOYEE_ID_PATTERN, formatEmployeeId } from '@/lib/requester-profile';
import { RequestMascot } from './RequestMascot';
import { ReqiConfirmDialog } from './ReqiConfirmDialog';
import { ReqiSuccessOverlay } from './ReqiSuccessOverlay';

const formSchema = z.object({
  employee_id: z.string()
    .min(1, 'Employee ID is required')
    .regex(EMPLOYEE_ID_PATTERN, 'Employee ID must be in format YYYY-BBB (e.g., 2025-322)'),
  full_name: z.string().min(2, 'Full name must be at least 2 characters').max(100),
  branch: z.string().min(2, 'Branch is required').max(100),
  task_type: z.enum(['tarpaulin_design', 'video_editing', 'poster_layout', 'social_media_content', 'other'] as const),
  photo_documentation_dates: z.array(z.date()).optional(),
  task_description: z.string().min(10, 'Description must be at least 10 characters'),
  target_completion_date: z.date({
    required_error: 'Target completion date is required',
  }),
  notes: z.string().max(500).optional(),
  facebook_post_image: z.instanceof(File).array().optional(),
  dimension: z.string().max(100).optional(),
}).superRefine((data, ctx) => {
  if (data.task_type === 'social_media_content' && (!data.facebook_post_image || data.facebook_post_image.length === 0)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Facebook post image is required.',
      path: ['facebook_post_image'],
    });
  }
  if ((data.task_type === 'tarpaulin_design' || data.task_type === 'poster_layout') && !data.dimension) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Dimension is required for tarpaulin and poster designs.',
      path: ['dimension'],
    });
  }
  if (data.task_type === 'video_editing' && (!data.photo_documentation_dates || data.photo_documentation_dates.length === 0)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Please select at least one date for Photo/Documentation.',
      path: ['photo_documentation_dates'],
    });
  }
});

type FormData = z.infer<typeof formSchema>;

// Field names as the requester sees them, in form order, for Reqi's "still missing" list.
const FIELD_LABELS: [keyof FormData, string][] = [
  ['employee_id', 'Employee ID'],
  ['full_name', 'Full Name'],
  ['branch', 'Branch'],
  ['task_type', 'Task Type'],
  ['photo_documentation_dates', 'Photo/Documentation dates'],
  ['dimension', 'Dimension'],
  ['task_description', 'Task Description'],
  ['target_completion_date', 'Target Completion Date'],
  ['facebook_post_image', 'Facebook post image'],
  ['notes', 'Notes'],
];

function listMissing(errors: FieldErrors<FormData>): string[] {
  return FIELD_LABELS.filter(([name]) => errors[name]).map(([, label]) => label);
}

function joinLabels(labels: string[]): string {
  if (labels.length <= 1) return labels[0] ?? '';
  return `${labels.slice(0, -1).join(', ')} and ${labels[labels.length - 1]}`;
}

interface RequestFormProps {
  onSuccess?: () => void;
}

export function RequestForm({ onSuccess }: RequestFormProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCancelOpen, setIsCancelOpen] = useState(false);
  // Counts submit attempts with missing fields, so the shake replays and Reqi reacts each time.
  const [missingAttempts, setMissingAttempts] = useState(0);
  // Valid form data waiting for the requester to confirm in Reqi's dialog.
  const [pendingRequest, setPendingRequest] = useState<FormData | null>(null);
  // Shown in Reqi's success celebration after the request is saved.
  const [submittedRequest, setSubmittedRequest] = useState<{ taskId: string; taskType: string; deadline: Date } | null>(null);
  const findOrCreateEmployee = useFindOrCreateEmployee();
  const createRequest = useCreateRequest();
  const navigate = useNavigate();

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      employee_id: '',
      full_name: '',
      branch: '',
      task_type: 'other',
      task_description: '',
      notes: '',
      facebook_post_image: [],
      dimension: '',
      photo_documentation_dates: [],
    },
  });

  const taskType = form.watch('task_type');
  const photoDocumentationDates = form.watch('photo_documentation_dates');
  const [photoDocRange, setPhotoDocRange] = useState<{ from: Date | null; to?: Date | null }>({ from: null, to: null });

  useEffect(() => {
    const loadRequesterProfile = async () => {
      const { data: { user }, error } = await supabase.auth.getUser();
      if (error) {
        toast.error('Unable to load your requester profile.');
        return;
      }
      if (!user) return;

      const profile = user.user_metadata;
      if (!form.getValues('employee_id') && typeof profile.employee_id === 'string') {
        form.setValue('employee_id', profile.employee_id);
      }
      if (!form.getValues('full_name') && typeof profile.full_name === 'string') {
        form.setValue('full_name', profile.full_name);
      }
      if (!form.getValues('branch') && typeof profile.branch === 'string') {
        form.setValue('branch', profile.branch);
      }
    };

    void loadRequesterProfile();
  }, [form]);

  useEffect(() => {
    if (taskType !== 'social_media_content') {
      form.setValue('facebook_post_image', [], { shouldValidate: true });
    }
    if (taskType !== 'tarpaulin_design' && taskType !== 'poster_layout') {
      form.setValue('dimension', '', { shouldValidate: true });
    }
  }, [form, taskType]);

  const uploadFacebookPostImages = async (files: File[], employeeId: string): Promise<string[]> => {
    const uploadedUrls: string[] = [];
    
    for (const file of files) {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const filePath = `facebook-posts/${employeeId}/${Date.now()}-${safeName}`;
      const { error: uploadError } = await supabase.storage
        .from('request-assets')
        .upload(filePath, file, { upsert: false });

      if (uploadError) {
        throw uploadError;
      }

      const { data: publicUrlData } = supabase.storage
        .from('request-assets')
        .getPublicUrl(filePath);

      uploadedUrls.push(publicUrlData.publicUrl);
    }
    
    return uploadedUrls;
  };

  async function onSubmit(data: FormData) {
    setIsSubmitting(true);
    try {
      // Get current user email
      const { data: { user } } = await supabase.auth.getUser();
      if (!user?.email) {
        throw new Error('User not authenticated');
      }

      // First, find or create the employee
      const employee = await findOrCreateEmployee.mutateAsync({
        employee_id: data.employee_id,
        full_name: data.full_name,
        branch: data.branch,
        email: user.email,
      });

      // Then create the request
      let facebookPostImageUrl: string | null = null;
      if (data.task_type === 'social_media_content' && data.facebook_post_image && data.facebook_post_image.length > 0) {
        const uploadedUrls = await uploadFacebookPostImages(
          data.facebook_post_image,
          employee.employee_id
        );
        // Store as JSON string since the column only supports one URL
        facebookPostImageUrl = JSON.stringify(uploadedUrls);
      }

      const created = await createRequest.mutateAsync({
        employee_id: employee.id,
        task_type: data.task_type,
        task_description: data.task_description,
        target_completion_date: data.target_completion_date.toISOString(),
        notes: data.notes || null,
        facebook_post_image_url: facebookPostImageUrl,
        dimension: data.dimension || null,
      });

      setSubmittedRequest({
        taskId: created.task_id,
        taskType: TASK_TYPE_LABELS[data.task_type],
        deadline: data.target_completion_date,
      });
      form.reset();
      setTimeout(() => {
        navigate(0);
      }, 10000);
    } catch (error) {
      console.error('Error submitting request:', error);
      const message = error instanceof Error ? error.message : 'Failed to submit request. Please try again.';
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  // onSuccess may close the surrounding dialog, so it waits until Reqi's celebration is closed.
  const closeSuccess = () => {
    setSubmittedRequest(null);
    onSuccess?.();
  };

  useEffect(() => {
    if (!submittedRequest) return;
    const timer = window.setTimeout(closeSuccess, 5000);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- restart only when a new request is submitted
  }, [submittedRequest]);

  const handleValid = (data: FormData) => {
    setMissingAttempts(0);
    setPendingRequest(data);
  };

  const handleInvalid = () => {
    setMissingAttempts((count) => count + 1);
  };

  const confirmSubmit = async () => {
    if (!pendingRequest) return;
    await onSubmit(pendingRequest);
    setPendingRequest(null);
  };

  const missingFields = listMissing(form.formState.errors);
  const showMissingAlert = missingAttempts > 0 && missingFields.length > 0;

  const handleCancelConfirm = () => {
    toast.success('Cancelled successfully.');
    form.reset();
    setIsCancelOpen(false);
    window.location.reload();
  };

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(handleValid, handleInvalid)}
        className={cn('space-y-6', missingAttempts > 0 && `form-shake-${missingAttempts % 2}`)}
        noValidate
      >
        <div className="space-y-4">
          <h3 className="text-lg font-semibold font-display text-foreground">Employee Information</h3>
          
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="employee_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    Employee ID <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      placeholder="2025-322"
                      inputMode="numeric"
                      maxLength={8}
                      {...field}
                      onChange={(event) => field.onChange(formatEmployeeId(event.target.value))}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="full_name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    Full Name <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input placeholder="Juan Dela Cruz" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="branch"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    Branch / Department <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input placeholder="Marketing Department" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </div>

        <div className="space-y-4">
          <h3 className="text-lg font-semibold font-display text-foreground">Task Details</h3>
          
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="task_type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    Task Type <span className="text-destructive">*</span>
                  </FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select task type" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {(Object.entries(TASK_TYPE_LABELS) as [TaskType, string][]).map(([value, label]) => (
                        <SelectItem key={value} value={value}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            {taskType === 'video_editing' && (
              <FormField
                control={form.control}
                name="photo_documentation_dates"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Photo/Documentation Dates <span className="text-destructive">*</span>
                    </FormLabel>
                    <Popover>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button
                            variant="outline"
                            className={cn(
                              'w-full pl-3 text-left font-normal hover:bg-[#006633] hover:text-white',
                              !field.value || field.value.length === 0 ? 'text-muted-foreground' : ''
                            )}
                          >
                            {field.value && field.value.length > 0 ? (
                              (() => {
                                // Check if dates are a continuous range
                                const sorted = [...field.value].sort((a, b) => a.getTime() - b.getTime());
                                if (sorted.length > 1) {
                                  let isContinuous = true;
                                  for (let i = 1; i < sorted.length; i++) {
                                    const prev = sorted[i - 1];
                                    const curr = sorted[i];
                                    if ((curr.getTime() - prev.getTime()) !== 86400000) {
                                      isContinuous = false;
                                      break;
                                    }
                                  }
                                  if (isContinuous) {
                                    // Show as range
                                    return <span>{`${format(sorted[0], 'MMMM d')}–${format(sorted[sorted.length - 1], 'd, yyyy')}`}</span>;
                                  }
                                }
                                // Otherwise, show as list
                                return sorted.map((date: Date, idx: number) => (
                                  <span key={idx}>{format(date, 'PPP')}{idx < sorted.length - 1 ? ', ' : ''}</span>
                                ));
                              })()
                            ) : (
                              <span>Select dates or range</span>
                            )}
                            <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <div className="space-y-2">
                          <Calendar
                            mode="range"
                            selected={photoDocRange}
                            onSelect={(range) => {
                              setPhotoDocRange({ from: range?.from ?? null, to: range?.to ?? null });
                              if (range?.from && range?.to) {
                                // Generate all dates between from and to
                                const dates = [];
                                const currentDate = new Date(range.from);
                                while (currentDate <= range.to) {
                                  dates.push(new Date(currentDate));
                                  currentDate.setDate(currentDate.getDate() + 1);
                                }
                                field.onChange(dates);
                              } else if (range?.from) {
                                field.onChange([range.from]);
                              } else {
                                field.onChange([]);
                              }
                            }}
                            disabled={(date) => date < new Date()}
                            initialFocus
                          />
                          <div className="text-xs text-muted-foreground">Select a range to auto-fill all days.</div>
                        </div>
                      </PopoverContent>
                    </Popover>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            {(taskType === 'tarpaulin_design' || taskType === 'poster_layout') && (
              <FormField
                control={form.control}
                name="dimension"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Dimension <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g., 3ft x 5ft, A4, 1920x1080px"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            {taskType === 'social_media_content' && (
              <FormField
                control={form.control}
                name="facebook_post_image"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Facebook Post Images <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <div className="space-y-4">
                        <Input
                          type="file"
                          accept="image/*"
                          multiple
                          onChange={(event) => {
                            const files = Array.from(event.target.files ?? []);
                            field.onChange(files);
                          }}
                        />
                        {field.value && field.value.length > 0 && (
                          <div className="space-y-2">
                            <p className="text-sm text-muted-foreground">
                              Selected {field.value.length} image(s):
                            </p>
                            <div className="flex flex-wrap gap-2">
                              {field.value.map((file: File, index: number) => (
                                <div
                                  key={index}
                                  className="flex items-center gap-2 bg-secondary px-3 py-1.5 rounded-md text-sm"
                                >
                                  <span className="truncate max-w-[150px]">{file.name}</span>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    className="h-4 w-4 p-0 hover:bg-destructive hover:text-white"
                                    onClick={() => {
                                      const newFiles = field.value.filter((_: File, i: number) => i !== index);
                                      field.onChange(newFiles);
                                    }}
                                  >
                                    ×
                                  </Button>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            <FormField
              control={form.control}
              name="target_completion_date"
              render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel>
                    Target Completion Date <span className="text-destructive">*</span>
                  </FormLabel>
                  <Popover>
                    <PopoverTrigger asChild>
                      <FormControl>
                        <Button
                          variant="outline"
                          className={cn(
                            'w-full pl-3 text-left font-normal hover:bg-[#006633] hover:text-white',
                            !field.value && 'text-muted-foreground'
                          )}
                        >
                          {field.value ? (
                            format(field.value, 'PPP')
                          ) : (
                            <span>Pick a date</span>
                          )}
                          <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                        </Button>
                      </FormControl>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={field.value}
                        onSelect={field.onChange}
                        disabled={(date) => date < new Date()}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <FormField
            control={form.control}
            name="task_description"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  Task Description <span className="text-destructive">*</span>
                </FormLabel>
                <FormControl>
                  <Textarea
                    placeholder="Describe the multimedia task in detail..."
                    className="min-h-[120px] resize-none"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="notes"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Additional Notes (Optional)</FormLabel>
                <FormControl>
                  <Textarea
                    placeholder="Any additional notes or special requirements..."
                    className="min-h-[80px] resize-none"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        {showMissingAlert ? (
          <div
            key={missingAttempts}
            role="alert"
            className="field-error-in flex items-center gap-3 rounded-xl border border-destructive/40 bg-destructive/5 p-3"
          >
            <RequestMascot
              svgClassName="w-14 shrink-0"
              bubbleSide="right"
              mood="oops"
              message={
                missingFields.length === 1
                  ? `Wait! I still need your ${missingFields[0]}.`
                  : `Wait! I still need ${missingFields.length} things: ${joinLabels(missingFields)}.`
              }
            />
          </div>
        ) : null}

        {submittedRequest ? (
          <ReqiSuccessOverlay
            title="Request submitted!"
            message={
              <>
                Reqi passed your {submittedRequest.taskType.toLowerCase()}
                {submittedRequest.taskId ? (
                  <>
                    {' '}(<span className="font-semibold text-foreground">{submittedRequest.taskId}</span>)
                  </>
                ) : null}{' '}
                to the multimedia team. It's due {format(submittedRequest.deadline, 'MMM d, yyyy')}. You can follow it
                in My Requests.
              </>
            }
            onClose={closeSuccess}
          />
        ) : null}

        <ReqiConfirmDialog
          open={Boolean(pendingRequest)}
          onOpenChange={(open) => {
            if (!open && !isSubmitting) setPendingRequest(null);
          }}
          pending={isSubmitting}
          bubble="Everything looks good! Ready to send this to the team?"
          title="Submit this request?"
          description={
            pendingRequest ? (
              <span className="block space-y-2 text-left">
                <span className="block rounded-lg bg-muted/60 p-3 text-sm text-foreground">
                  <span className="block">
                    <span className="font-semibold">Task:</span> {TASK_TYPE_LABELS[pendingRequest.task_type]}
                  </span>
                  <span className="block">
                    <span className="font-semibold">Needed by:</span> {format(pendingRequest.target_completion_date, 'PPP')}
                  </span>
                  <span className="line-clamp-2 block break-words">
                    <span className="font-semibold">Details:</span> {pendingRequest.task_description}
                  </span>
                </span>
                <span className="block text-center">
                  Please double-check everything. Once it's sent, the multimedia team will start working on it.
                </span>
              </span>
            ) : null
          }
          cancelLabel="Let me check again"
          confirmLabel="Yes, submit it"
          pendingLabel="Submitting..."
          onConfirm={() => void confirmSubmit()}
        />

        <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
          <AlertDialog open={isCancelOpen} onOpenChange={setIsCancelOpen}>
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsCancelOpen(true)}
              disabled={isSubmitting}
              className="hover:bg-red-600 hover:text-white"
            >
              Cancel
            </Button>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Cancel request?</AlertDialogTitle>
                <AlertDialogDescription>
                  Are you sure you want to cancel this request? Your changes will be lost.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel className="hover:bg-[#006633] hover:text-white">No</AlertDialogCancel>
                <AlertDialogAction
                  onClick={handleCancelConfirm}
                  className="bg-[#c40233] text-white hover:bg-[#a10028]"
                >
                  Yes
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          <Button
            type="submit"
            className="bg-primary hover:bg-[#ffd800] hover:text-[#006633]"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Submitting...
              </>
            ) : (
              'Submit Request'
            )}
          </Button>
        </div>
      </form>
    </Form>
  );
}
