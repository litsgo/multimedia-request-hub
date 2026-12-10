import { useMemo, useState, useEffect } from 'react';
import {
  format,
  startOfMonth,
  endOfMonth,
  isWithinInterval,
} from 'date-fns';
import * as XLSX from 'xlsx';
import { Download, Eye, EyeOff, KeyRound, Search } from 'lucide-react';
import { Header } from '@/components/Header';
import { Dashboard } from '@/components/Dashboard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useRequests } from '@/hooks/useRequests';
import { STATUS_LABELS, TASK_TYPE_LABELS } from '@/types';
import type { RequestWithEmployee, TaskStatus, TaskType } from '@/types';
import { toast } from 'sonner';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { getDashboardRole, type DashboardRole } from '@/lib/dashboard-access';
import { diagnoseLoginError, reqiLoginReaction, type LoginErrorDiagnosis } from '@/lib/login-errors';
import { LoginFieldError } from '@/components/LoginFieldError';
import { cn } from '@/lib/utils';
import { RequestMascot } from '@/components/RequestMascot';
import { DashboardBackdrop } from '@/components/DashboardBackdrop';
import { DeletionLogDialog } from '@/components/DeletionLogDialog';
import { usePendingPasswordChangeRequests } from '@/hooks/usePasswordChangeRequests';
import { MonthPicker } from '@/components/MonthPicker';
import { countByMonth } from '@/lib/month-counts';
import { getCompletionTiming } from '@/lib/completion';
import { ReqiLogoutDialog } from '@/components/ReqiLogoutDialog';

// Reqi greets the admin as "Admin" and everyone else by first name.
function getWelcomeName(role: DashboardRole, fullName: unknown): string {
  if (role === 'admin') return 'Admin';
  return typeof fullName === 'string' && fullName.trim() ? fullName.trim().split(/\s+/)[0] : 'there';
}

const Admin = () => {
  const { data: requests = [], isLoading } = useRequests();
  const [dashboardRole, setDashboardRole] = useState<Exclude<DashboardRole, 'requester'> | null>(null);
  const [hasCheckedSession, setHasCheckedSession] = useState(false);
  const [welcomeName, setWelcomeName] = useState('there');
  // Last failed sign-in: which field is wrong, plus an id so each attempt replays the shake.
  const { data: passwordRequests = [] } = usePendingPasswordChangeRequests(dashboardRole === 'admin');
  const [loginIssue, setLoginIssue] = useState<(LoginErrorDiagnosis & { attempt: number }) | null>(null);
  const navigate = useNavigate();
  const isAuthenticated = dashboardRole !== null;

  useEffect(() => {
    let active = true;

    const checkDashboardAccess = async () => {
      try {
        const { data: { session }, error } = await supabase.auth.getSession();
        if (error) throw error;
        if (!active) return;

        if (session?.user) {
          const role = getDashboardRole(session.user.email);
          setWelcomeName(getWelcomeName(role, session.user.user_metadata?.full_name));
          setDashboardRole(role === 'requester' ? null : role);
        } else {
          // Admin actions (complete, set password, delete) need a real Supabase session,
          // so without one the dashboard shows the login form.
          setDashboardRole(null);
        }
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'Unable to verify dashboard access.');
        setDashboardRole(null);
      } finally {
        if (active) setHasCheckedSession(true);
      }
    };

    void checkDashboardAccess();
    return () => {
      active = false;
    };
  }, []);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState(() => format(new Date(), 'yyyy-MM'));
  const [searchQuery, setSearchQuery] = useState('');

  const monthCounts = useMemo(() => countByMonth(requests.map((request) => request.date_requested)), [requests]);

  const toExportRow = (request: RequestWithEmployee) => ({
    'Task ID': request.task_id,
    'Requester Name': request.employee.full_name,
    'Employee ID': request.employee.employee_id,
    'Branch / Department': request.employee.branch,
    Email: request.employee.email ?? '',
    'Task Type': TASK_TYPE_LABELS[request.task_type as TaskType],
    Description: request.task_description,
    'Date Requested': format(new Date(request.date_requested), 'yyyy-MM-dd'),
    Deadline: format(new Date(request.target_completion_date), 'yyyy-MM-dd'),
    Status: STATUS_LABELS[request.status as TaskStatus],
    // Completion is recorded when the output is delivered with the Complete button.
    'Date Completed': request.completed_at ? format(new Date(request.completed_at), 'yyyy-MM-dd') : '',
    'Time Completed': request.completed_at ? format(new Date(request.completed_at), 'hh:mm a') : '',
    'Completed On Time': getCompletionTiming(request.completed_at, request.target_completion_date)?.label ?? '',
    Notes: request.notes ?? '',
  });

  const exportRows = useMemo(() => {
    const [year, month] = selectedMonth.split('-').map(Number);
    const interval = {
      start: startOfMonth(new Date(year, month - 1)),
      end: endOfMonth(new Date(year, month - 1)),
    };

    return requests
      .filter((request) => {
        const requestedDate = new Date(request.date_requested);
        return isWithinInterval(requestedDate, interval);
      })
      .map(toExportRow);
  }, [requests, selectedMonth]);

  const canDownload = (rowCount: number) => {
    if (isLoading) {
      toast.info('Loading requests. Please try again in a moment.');
      return false;
    }

    if (!isAuthenticated) {
      toast.error('Please log in to download reports.');
      return false;
    }

    if (rowCount === 0) {
      toast.warning('No requests available to export.');
      return false;
    }

    return true;
  };

  const downloadCsv = (rows: ReturnType<typeof toExportRow>[], fileName: string) => {
    if (!canDownload(rows.length)) return;

    const worksheet = XLSX.utils.json_to_sheet(rows);
    const csv = XLSX.utils.sheet_to_csv(worksheet);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });

    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.setAttribute('download', fileName);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(link.href);
  };

  const handleExport = () => {
    const monthLabel = format(new Date(`${selectedMonth}-01`), 'yyyy-MM');
    downloadCsv(exportRows, `Multimedia Request Report Form-${monthLabel}.csv`);
  };

  // Excel workbook with a Summary sheet followed by one sheet per month, oldest month first.
  const handleExportAll = () => {
    if (!canDownload(requests.length)) return;

    const requestsByMonth = new Map<string, RequestWithEmployee[]>();
    [...requests]
      .sort((a, b) => new Date(a.date_requested).getTime() - new Date(b.date_requested).getTime())
      .forEach((request) => {
        const monthKey = format(new Date(request.date_requested), 'yyyy-MM');
        requestsByMonth.set(monthKey, [...(requestsByMonth.get(monthKey) ?? []), request]);
      });

    const countByStatus = (monthRequests: RequestWithEmployee[]) =>
      Object.fromEntries(
        (Object.entries(STATUS_LABELS) as [TaskStatus, string][]).map(([status, label]) => [
          label,
          monthRequests.filter((request) => request.status === status).length,
        ]),
      );

    const summaryRows = [...requestsByMonth.entries()].map(([monthKey, monthRequests]) => ({
      Month: format(new Date(`${monthKey}-01T00:00:00`), 'MMMM yyyy'),
      'Total Requests': monthRequests.length,
      ...countByStatus(monthRequests),
    }));
    summaryRows.push({ Month: 'All Months', 'Total Requests': requests.length, ...countByStatus(requests) });

    const workbook = XLSX.utils.book_new();
    const summarySheet = XLSX.utils.json_to_sheet(summaryRows);
    summarySheet['!cols'] = [{ wch: 18 }, { wch: 15 }, { wch: 10 }, { wch: 12 }, { wch: 12 }, { wch: 11 }];
    XLSX.utils.book_append_sheet(workbook, summarySheet, 'Summary');

    requestsByMonth.forEach((monthRequests, monthKey) => {
      const sheet = XLSX.utils.json_to_sheet(monthRequests.map(toExportRow));
      sheet['!cols'] = [14, 26, 13, 24, 30, 22, 50, 15, 12, 12, 15, 14, 18, 40].map((wch) => ({ wch }));
      if (sheet['!ref']) sheet['!autofilter'] = { ref: sheet['!ref'] };
      XLSX.utils.book_append_sheet(workbook, sheet, format(new Date(`${monthKey}-01T00:00:00`), 'MMMM yyyy'));
    });

    XLSX.writeFile(workbook, `Multimedia Request Report Form-All-${format(new Date(), 'yyyy-MM-dd')}.xlsx`);
  };

  const emailHasIssue = loginIssue?.field === 'email' || loginIssue?.field === 'both';
  const passwordHasIssue = loginIssue?.field === 'password' || loginIssue?.field === 'both';

  const handleLogin = async (event: React.FormEvent) => {
    event.preventDefault();

    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (data.user) {
        const role = getDashboardRole(data.user.email);
        if (role === 'requester') {
          const { error: signOutError } = await supabase.auth.signOut();
          setLoginIssue({ field: 'email', message: 'This account does not have dashboard access.', attempt: Date.now() });
          if (signOutError) toast.error(`Sign out failed: ${signOutError.message}`);
          return;
        }

        setLoginIssue(null);
        setDashboardRole(role);
        setWelcomeName(getWelcomeName(role, data.user.user_metadata?.full_name));
        setEmail('');
        setPassword('');
        toast.success('Logged in successfully.');
        return;
      }

      const diagnosis: LoginErrorDiagnosis = error
        ? await diagnoseLoginError(error, email)
        : { message: 'Invalid email or password.', field: 'both' };
      setLoginIssue({ ...diagnosis, attempt: Date.now() });
      // Field errors are shown on the form by Reqi; the toast covers everything else.
      if (diagnosis.field === null) toast.error(diagnosis.message);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to sign in.');
    }
  };

  const handleLogout = () => {
    void supabase.auth.signOut();
    setDashboardRole(null);
    toast.success('Logged out.');
    navigate('/');
  };

  return (
    <div className="relative isolate min-h-screen bg-background">
      {isAuthenticated ? <DashboardBackdrop /> : null}
      <Header />
      <main className="container mx-auto px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-end mb-6">
          {isAuthenticated ? (
            <div className="flex flex-wrap gap-2 justify-end w-full items-center">
              <Label htmlFor="export-month" className="shrink-0">
                Export month
              </Label>
              <MonthPicker id="export-month" value={selectedMonth} onChange={setSelectedMonth} counts={monthCounts} />
              {dashboardRole === 'admin' ? (
                <Button asChild variant="outline" className="gap-2">
                  <Link to="/requester-accounts">
                    Manage Requester Account
                    {passwordRequests.length > 0 ? (
                      <span
                        className="ml-1 rounded-full bg-accent px-2 py-0.5 text-xs font-bold text-accent-foreground"
                        aria-label={`${passwordRequests.length} password change request${passwordRequests.length === 1 ? '' : 's'}`}
                      >
                        {passwordRequests.length}
                      </span>
                    ) : null}
                  </Link>
                </Button>
              ) : null}
              {dashboardRole === 'admin' ? <DeletionLogDialog /> : null}
              <Button onClick={handleExport} className="gap-2" disabled={isLoading}>
                <Download className="h-4 w-4" />
                Download CSV Report
              </Button>
              <Button
                onClick={handleExportAll}
                className="gap-2 bg-accent text-accent-foreground hover:bg-accent/90"
                disabled={isLoading}
              >
                <Download className="h-4 w-4" />
                Download All Requests (Excel)
              </Button>
              {dashboardRole === 'viewer-requester' ? (
                <Button asChild variant="outline" className="gap-2">
                  <Link to="/requester">My Requester Page</Link>
                </Button>
              ) : null}
              <ReqiLogoutDialog audience={dashboardRole === 'admin' ? 'admin' : 'viewer'} onConfirm={handleLogout}>
                <Button variant="outline">Log out</Button>
              </ReqiLogoutDialog>
            </div>
          ) : null}
        </div>

        {!hasCheckedSession ? (
          <p className="py-12 text-center text-muted-foreground" role="status">
            Checking dashboard access...
          </p>
        ) : !isAuthenticated ? (
          <div className="mx-auto flex max-w-4xl flex-col items-center gap-4 md:flex-row md:justify-center md:gap-8">
            <RequestMascot
              key={loginIssue?.attempt ?? 'welcome'}
              className="w-36 animate-fade-in md:w-52"
              mood={loginIssue ? 'oops' : 'idle'}
              message={loginIssue ? reqiLoginReaction(loginIssue) : "Hi, I'm Reqi! Welcome back. Sign in and let's get to work."}
            />
            <Card className="w-full max-w-md shadow-card overflow-hidden border-t-4 border-t-primary animate-fade-in">
              <CardHeader>
                <CardTitle className="font-display text-xl">Admin Login</CardTitle>
                <CardDescription>
                  Sign in with your Supabase account for secure account deletion and request-output emails.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form className="space-y-4" onSubmit={handleLogin}>
                  <div className="space-y-2">
                    <Label htmlFor="admin-email" className={cn(emailHasIssue && 'text-destructive')}>Email</Label>
                    <div key={`email-${emailHasIssue ? loginIssue?.attempt : 'ok'}`} className={cn(emailHasIssue && 'field-shake')}>
                      <Input
                        id="admin-email"
                        type="email"
                        autoComplete="email"
                        value={email}
                        onChange={(event) => {
                          setEmail(event.target.value);
                          if (emailHasIssue) setLoginIssue(null);
                        }}
                        placeholder="multimediabugemco@gmail.com"
                        aria-invalid={emailHasIssue}
                        aria-describedby={loginIssue?.field === 'email' ? 'admin-email-error' : undefined}
                        className={cn(emailHasIssue && 'border-destructive focus-visible:ring-destructive')}
                      />
                    </div>
                    {loginIssue?.field === 'email' ? <LoginFieldError id="admin-email-error" message={loginIssue.message} /> : null}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="admin-password" className={cn(passwordHasIssue && 'text-destructive')}>Password</Label>
                    <div
                      key={`password-${passwordHasIssue ? loginIssue?.attempt : 'ok'}`}
                      className={cn('relative', passwordHasIssue && 'field-shake')}
                    >
                      <Input
                        id="admin-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        value={password}
                        onChange={(event) => {
                          setPassword(event.target.value);
                          if (passwordHasIssue) setLoginIssue(null);
                        }}
                        placeholder="Enter password"
                        aria-invalid={passwordHasIssue}
                        aria-describedby={passwordHasIssue ? 'admin-password-error' : undefined}
                        className={cn('pr-10', passwordHasIssue && 'border-destructive focus-visible:ring-destructive')}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((current) => !current)}
                        className="absolute inset-y-0 right-3 flex items-center justify-center text-muted-foreground"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                      </button>
                    </div>
                    {passwordHasIssue && loginIssue ? (
                      <LoginFieldError id="admin-password-error" message={loginIssue.message} />
                    ) : null}
                  </div>
                  <Button type="submit" className="w-full">
                    Log in
                  </Button>
                </form>
                <div className="mt-4">
                  <Button
                    asChild
                    variant="ghost"
                    className="w-full hover:bg-[#ffd800] hover:text-[#006633]"
                  >
                    <Link to="/">Back</Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        ) : (
          <>
            {dashboardRole === 'admin' && passwordRequests.length > 0 ? (
              <div
                role="alert"
                className="reqi-slide-in mb-6 flex flex-col gap-3 overflow-hidden rounded-2xl border-2 border-accent bg-accent/10 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <RequestMascot
                  svgClassName="w-16 sm:w-20"
                  bubbleSide="right"
                  mood="working"
                  message={
                    passwordRequests.length === 1
                      ? `Heads up, Admin! ${passwordRequests[0].requester_name ?? passwordRequests[0].requester_email} asked you to change their password (${format(new Date(passwordRequests[0].requested_at), 'MMM d, h:mm a')}).`
                      : `Heads up, Admin! ${passwordRequests.length} requesters asked you to change their password: ${passwordRequests
                          .map((request) => request.requester_name ?? request.requester_email)
                          .join(', ')}.`
                  }
                />
                <Button asChild className="action-btn action-btn-key shrink-0 gap-2">
                  <Link to="/requester-accounts">
                    <KeyRound className="h-4 w-4" />
                    Review requests
                  </Link>
                </Button>
              </div>
            ) : null}

            <div className="grid gap-6">
              <div className="mb-4">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Search by task ID, requester name, or description..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-9"
                  />
                </div>
              </div>
            </div>

            <Dashboard 
              requests={requests.filter((request) => {
                const query = searchQuery.trim().toLowerCase();
                if (!query) return true;

                const taskId = request.task_id?.toLowerCase() ?? '';
                const requester = request.employee?.full_name?.toLowerCase() ?? '';
                const description = request.task_description?.toLowerCase() ?? '';
                const branch = request.employee?.branch?.toLowerCase() ?? '';
                const taskType = TASK_TYPE_LABELS[request.task_type as TaskType]?.toLowerCase() ?? '';

                return (
                  taskId.includes(query) ||
                  requester.includes(query) ||
                  description.includes(query) ||
                  branch.includes(query) ||
                  taskType.includes(query)
                );
              })} 
              isLoading={isLoading} 
              hideNewRequestButton
              welcomeName={welcomeName}
              readOnly={dashboardRole === 'viewer' || dashboardRole === 'viewer-requester'}
            />
          </>
        )}
      </main>
    </div>
  );
};

export default Admin;
