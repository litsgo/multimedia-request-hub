import { useMemo, useState } from 'react';
import { format, startOfWeek, endOfWeek, startOfMonth, endOfMonth, startOfYear, endOfYear, isWithinInterval } from 'date-fns';
import { FileText, Clock, CheckCircle, XCircle, Plus, Filter } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { StatsCard } from './StatsCard';
import { cn } from '@/lib/utils';
import { MonthPicker } from './MonthPicker';
import { countByMonth } from '@/lib/month-counts';
import { RequestMascot } from './RequestMascot';
import { RequestForm } from './RequestForm';
import { RequestsTable } from './RequestsTable';
import { useRequests } from '@/hooks/useRequests';
import type { RequestWithEmployee, TaskStatus } from '@/types';

type ReportPeriod = 'all' | 'weekly' | 'monthly' | 'yearly';

const PERIOD_TABS: { value: ReportPeriod; label: string }[] = [
  { value: 'all', label: 'All Time' },
  { value: 'weekly', label: 'This Week' },
  { value: 'monthly', label: 'By Month' },
  { value: 'yearly', label: 'This Year' },
];
type StatusFilter = 'all' | TaskStatus;

interface DashboardProps {
  requests?: RequestWithEmployee[];
  isLoading?: boolean;
  hideNewRequestButton?: boolean;
  readOnly?: boolean;
  /** Name Reqi greets in the header, e.g. "Admin" or the viewer's first name. */
  welcomeName?: string;
}

export function Dashboard({
  requests: requestsProp,
  isLoading: isLoadingProp,
  hideNewRequestButton = false,
  readOnly = false,
  welcomeName,
}: DashboardProps) {
  const { data: fetchedRequests = [], isLoading: fetchedLoading } = useRequests();
  const requests = requestsProp ?? fetchedRequests;
  const isLoading = isLoadingProp ?? fetchedLoading;
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [reportPeriod, setReportPeriod] = useState<ReportPeriod>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [selectedMonth, setSelectedMonth] = useState(() => format(new Date(), 'yyyy-MM'));

  const filteredRequests = useMemo(() => {
    const now = new Date();
    let filtered = [...requests];

    // Filter by period
    if (reportPeriod !== 'all') {
      let start: Date, end: Date;

      switch (reportPeriod) {
        case 'weekly':
          start = startOfWeek(now, { weekStartsOn: 1 });
          end = endOfWeek(now, { weekStartsOn: 1 });
          break;
        case 'monthly': {
          const [year, month] = selectedMonth.split('-').map(Number);
          start = startOfMonth(new Date(year, month - 1));
          end = endOfMonth(new Date(year, month - 1));
          break;
        }
        case 'yearly':
          start = startOfYear(now);
          end = endOfYear(now);
          break;
        default:
          start = new Date(0);
          end = now;
      }

      filtered = filtered.filter((req) =>
        isWithinInterval(new Date(req.date_requested), { start, end })
      );
    }

    // Filter by status
    if (statusFilter !== 'all') {
      filtered = filtered.filter((req) => req.status === statusFilter);
    }

    return filtered;
  }, [requests, reportPeriod, statusFilter, selectedMonth]);

  // Request counts per month for the month picker (all statuses, so the numbers stay stable).
  const monthCounts = useMemo(() => countByMonth(requests.map((request) => request.date_requested)), [requests]);

  const periodLabel =
    reportPeriod === 'all'
      ? 'from all time'
      : reportPeriod === 'weekly'
        ? 'from this week'
        : reportPeriod === 'yearly'
          ? `from ${format(new Date(), 'yyyy')}`
          : `from ${format(new Date(`${selectedMonth}-01T00:00:00`), 'MMMM yyyy')}`;

  const stats = useMemo(() => {
    const total = filteredRequests.length;
    const pending = filteredRequests.filter((r) => r.status === 'pending').length;
    const inProgress = filteredRequests.filter((r) => r.status === 'in_progress').length;
    const completed = filteredRequests.filter((r) => r.status === 'completed').length;
    const cancelled = filteredRequests.filter((r) => r.status === 'cancelled').length;

    return { total, pending, inProgress, completed, cancelled };
  }, [filteredRequests]);

  const mascotStatus = isLoading
    ? 'Gathering the latest requests...'
    : stats.total === 0
      ? 'No requests here yet. All quiet!'
      : readOnly
        ? `Here are ${stats.total} request${stats.total === 1 ? '' : 's'} for you to review.`
        : stats.pending > 0
          ? `${stats.pending} new request${stats.pending === 1 ? ' is' : 's are'} waiting. Let's get creating!`
          : stats.inProgress > 0
            ? `${stats.inProgress} in progress and nothing new waiting. Keep it up!`
            : 'All caught up! Every request is handled.';
  const mascotMessage = welcomeName ? `Welcome back, ${welcomeName}! ${mascotStatus}` : mascotStatus;

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8 sm:px-6 lg:px-8">
        {/* Page Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
            <div>
              <h2 className="text-2xl font-bold font-display text-foreground">Dashboard</h2>
              <p className="text-muted-foreground">
                {readOnly ? 'View multimedia requests' : 'Track and manage multimedia requests'}
              </p>
            </div>
            <RequestMascot
              className="animate-fade-in"
              svgClassName="w-16 sm:w-20"
              bubbleSide="right"
              message={mascotMessage}
            />
          </div>

          {!hideNewRequestButton ? (
            <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
              <DialogTrigger asChild>
                <Button className="gap-2 bg-primary hover:bg-primary/90">
                  <Plus className="h-4 w-4" />
                  New Request
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle className="font-display text-xl">Submit New Request</DialogTitle>
                </DialogHeader>
                <RequestForm onSuccess={() => setIsFormOpen(false)} />
              </DialogContent>
            </Dialog>
          ) : null}
        </div>

        {/* Stats Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-8">
          <StatsCard
            title="Total Requests"
            value={stats.total}
            icon={FileText}
          />
          <StatsCard
            title="Pending"
            delayMs={100}
            value={stats.pending}
            icon={Clock}
          />
          <StatsCard
            title="In Progress"
            delayMs={200}
            value={stats.inProgress}
            icon={Filter}
          />
          <StatsCard
            title="Completed"
            delayMs={300}
            value={stats.completed}
            icon={CheckCircle}
          />
        </div>

        {/* Filters and Table */}
        <div className="rounded-xl bg-card p-6 shadow-card">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-6">
            <div>
              <h3 className="text-lg font-semibold font-display text-foreground">
                All Requests
              </h3>
              <p className="text-sm text-muted-foreground" aria-live="polite">
                Showing <span className="font-semibold text-primary">{filteredRequests.length}</span>{' '}
                request{filteredRequests.length === 1 ? '' : 's'} {periodLabel}
              </p>
            </div>

            <div className="flex flex-wrap gap-3 items-center">
              <div role="tablist" aria-label="Report period" className="inline-flex flex-wrap rounded-lg bg-muted p-1">
                {PERIOD_TABS.map(({ value, label }) => (
                  <button
                    key={value}
                    type="button"
                    role="tab"
                    aria-selected={reportPeriod === value}
                    onClick={() => setReportPeriod(value)}
                    className={cn(
                      'rounded-md px-3 py-1.5 text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      reportPeriod === value
                        ? 'bg-primary text-primary-foreground shadow-sm'
                        : 'text-muted-foreground hover:bg-card hover:text-primary',
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {reportPeriod === 'monthly' ? (
                <MonthPicker
                  value={selectedMonth}
                  onChange={setSelectedMonth}
                  counts={monthCounts}
                  className="animate-fade-in"
                />
              ) : null}

              <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as StatusFilter)}>
                <SelectTrigger className="w-[140px]">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="in_progress">In Progress</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="cancelled">Cancelled</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <RequestsTable requests={filteredRequests} isLoading={isLoading} readOnly={readOnly} />
        </div>
      </div>
    </div>
  );
}
