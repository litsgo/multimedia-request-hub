import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, ArrowLeft, Eye, EyeOff, KeyRound, Pencil, Trash2 } from 'lucide-react';
import { Header } from '@/components/Header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useEmployees, useUpdateEmployee, useDeleteEmployee } from '@/hooks/useEmployees';
import type { Employee } from '@/types';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { useQueryClient } from '@tanstack/react-query';
import {
  usePendingPasswordChangeRequests,
  useRejectPasswordChangeRequest,
  type PasswordChangeRequest,
} from '@/hooks/usePasswordChangeRequests';
import { Textarea } from '@/components/ui/textarea';
import { supabase } from '@/integrations/supabase/client';
import { ADMIN_EMAIL, getDashboardRole } from '@/lib/dashboard-access';
import { formatEmployeeId } from '@/lib/requester-profile';
import { ReqiConfirmDialog } from '@/components/ReqiConfirmDialog';
import { RequestMascot } from '@/components/RequestMascot';

function firstNameOf(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] || 'this requester';
}

const RequesterAccountsPage = () => {
  const [employeeSearchQuery, setEmployeeSearchQuery] = useState('');
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [passwordEmployee, setPasswordEmployee] = useState<Employee | null>(null);
  // Set after the temporary password is emailed; Reqi celebrates briefly before the dialog closes.
  const [passwordEmailedTo, setPasswordEmailedTo] = useState<string | null>(null);
  const [temporaryPassword, setTemporaryPassword] = useState('');
  const [confirmTemporaryPassword, setConfirmTemporaryPassword] = useState('');
  const [showTemporaryPassword, setShowTemporaryPassword] = useState(false);
  const [isSettingPassword, setIsSettingPassword] = useState(false);
  const [employeeForm, setEmployeeForm] = useState({
    id: '',
    employee_id: '',
    full_name: '',
    branch: '',
    email: '',
  });
  const [isSavingEmployee, setIsSavingEmployee] = useState(false);
  const [dialogMode, setDialogMode] = useState<'view' | 'edit'>('view');
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isCheckingAccess, setIsCheckingAccess] = useState(true);
  const navigate = useNavigate();

  const {
    data: employees = [],
    isLoading: isEmployeesLoading,
    isError: isEmployeesError,
    error: employeesError,
  } = useEmployees();
  const updateEmployee = useUpdateEmployee();
  const deleteEmployee = useDeleteEmployee();
  const queryClient = useQueryClient();
  const { data: passwordRequests = [] } = usePendingPasswordChangeRequests();
  // employees.id -> their pending "please change my password" request
  const pendingPasswordRequest = new Map(passwordRequests.map((request) => [request.employee_id, request]));
  const rejectPasswordRequest = useRejectPasswordChangeRequest();
  const [requestToReject, setRequestToReject] = useState<PasswordChangeRequest | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  const confirmRejectPasswordRequest = async () => {
    if (!requestToReject) return;
    try {
      await rejectPasswordRequest.mutateAsync({ id: requestToReject.id, reason: rejectionReason });
      toast.success(`Password change request from ${requestToReject.requester_name ?? requestToReject.requester_email} rejected.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to reject this request.');
    } finally {
      setRequestToReject(null);
      setRejectionReason('');
    }
  };

  useEffect(() => {
    let active = true;

    const checkAccess = async () => {
      try {
        const { data: { user }, error } = await supabase.auth.getUser();
        if (error) throw error;
        if (!active) return;

        const role = user ? getDashboardRole(user.email) : 'requester';

        if (role === 'admin') {
          setIsCheckingAccess(false);
          return;
        }

        toast.error('Requester account management is restricted to admins.');
        navigate('/admin', { replace: true });
      } catch {
        toast.error('Unable to verify admin access.');
        navigate('/admin', { replace: true });
      }
    };

    void checkAccess();
    return () => {
      active = false;
    };
  }, [navigate]);

  const trimmedSearch = employeeSearchQuery.trim();
  const reqiIdleMessage = isEmployeesLoading
    ? 'Gathering the requester accounts...'
    : isEmployeesError
      ? "Uh oh, I couldn't load the accounts. Try refreshing the page."
      : trimmedSearch
        ? null
        : employees.length === 0
          ? 'No requester accounts yet. They appear here when people sign up.'
          : `Hi, Admin! There ${employees.length === 1 ? 'is 1 requester account' : `are ${employees.length} requester accounts`}. Need to edit one, set a temporary password, or tidy up? I'm here to help.`;

  const filteredEmployees = useMemo(() => {
    const query = employeeSearchQuery.trim().toLowerCase();
    if (!query) return employees;

    return employees.filter((employee) => {
      const fullName = employee.full_name.toLowerCase();
      const employeeId = employee.employee_id.toLowerCase();
      const branch = employee.branch.toLowerCase();
      const emailValue = employee.email?.trim().toLowerCase() ?? '';
      return (
        fullName.includes(query) ||
        employeeId.includes(query) ||
        branch.includes(query) ||
        emailValue.includes(query)
      );
    });
  }, [employees, employeeSearchQuery]);

  const baseReqiMessage =
    reqiIdleMessage ??
    (filteredEmployees.length === 0
      ? `Hmm, no one matches "${trimmedSearch}". Try a different name, email, branch, or Employee ID.`
      : `Found ${filteredEmployees.length} matching account${filteredEmployees.length === 1 ? '' : 's'}!`);
  // Pending "please change my password" requests come first, so the admin sees them right away.
  const reqiMessage =
    passwordRequests.length > 0 && !trimmedSearch && !isEmployeesLoading
      ? `Heads up, Admin! ${passwordRequests.length === 1 ? `${passwordRequests[0].requester_name ?? 'A requester'} asked` : `${passwordRequests.length} requesters asked`} for a password change. Look for the yellow "Password change requested" tag, then click Set password or Reject.`
      : baseReqiMessage;

  const openEmployeeEditor = (employee: Employee) => {
    setDialogMode('edit');
    setSelectedEmployee(employee);
    setEmployeeForm({
      id: employee.id,
      employee_id: employee.employee_id,
      full_name: employee.full_name,
      branch: employee.branch,
      email: employee.email ?? '',
    });
  };

  const openEmployeeViewer = (employee: Employee) => {
    setDialogMode('view');
    setSelectedEmployee(employee);
    setEmployeeForm({
      id: employee.id,
      employee_id: employee.employee_id,
      full_name: employee.full_name,
      branch: employee.branch,
      email: employee.email ?? '',
    });
  };

  const openDeleteEmployeeDialog = (employee: Employee) => {
    openEmployeeViewer(employee);
    setIsDeleteDialogOpen(true);
  };

  const closePasswordDialog = () => {
    setPasswordEmailedTo(null);
    setPasswordEmployee(null);
    setTemporaryPassword('');
    setConfirmTemporaryPassword('');
    setShowTemporaryPassword(false);
  };

  const openPasswordDialog = (employee: Employee) => {
    setPasswordEmployee(employee);
    setTemporaryPassword('');
    setConfirmTemporaryPassword('');
    setShowTemporaryPassword(false);
  };

  const closeEmployeeEditor = () => {
    setSelectedEmployee(null);
    setDialogMode('view');
    setIsDeleteDialogOpen(false);
    setEmployeeForm({
      id: '',
      employee_id: '',
      full_name: '',
      branch: '',
      email: '',
    });
  };

  const handleEmployeeFormChange = (field: keyof typeof employeeForm, value: string) => {
    setEmployeeForm((current) => ({ ...current, [field]: value }));
  };

  const handleSaveEmployee = async () => {
    if (!selectedEmployee) return;

    setIsSavingEmployee(true);
    try {
      await updateEmployee.mutateAsync(employeeForm);
      toast.success('Requester account updated successfully.');
      closeEmployeeEditor();
    } catch (error) {
      console.error('Employee update failed:', error);
      toast.error('Unable to update requester account.');
    } finally {
      setIsSavingEmployee(false);
    }
  };

  const handleDeleteEmployee = async () => {
    if (!selectedEmployee) return;

    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (user?.email?.trim().toLowerCase() !== ADMIN_EMAIL.toLowerCase()) {
        throw new Error('Sign in with the admin Supabase account before deleting requester accounts.');
      }

      await deleteEmployee.mutateAsync(selectedEmployee.id);
      toast.success('Requester account deleted successfully.');
      setIsDeleteDialogOpen(false);
      closeEmployeeEditor();
    } catch (error) {
      console.error('Delete failed:', error);
      toast.error(error instanceof Error ? error.message : 'Unable to delete requester account.');
    }
  };

  // Reqi coaches the admin through the Set Password form as they type.
  const passwordReqi = ((): { message: string; mood: 'idle' | 'working' | 'celebrate' } => {
    const name = firstNameOf(passwordEmployee?.full_name ?? '');
    if (passwordEmailedTo) return { message: `Done! I emailed the temporary password to ${passwordEmailedTo}.`, mood: 'celebrate' };
    if (isSettingPassword) return { message: 'Setting the password and emailing it now...', mood: 'working' };
    if (!temporaryPassword) return { message: `Let's create a temporary password for ${name}!`, mood: 'idle' };
    if (temporaryPassword.trim().length < 8) return { message: 'A little longer, please. At least 8 characters.', mood: 'working' };
    if (!confirmTemporaryPassword) return { message: 'Nice! Now type it once more to confirm.', mood: 'idle' };
    if (temporaryPassword !== confirmTemporaryPassword) return { message: "Hmm, the two passwords don't match yet.", mood: 'working' };
    return passwordEmployee?.email
      ? { message: `Looks good! I'll email it to ${passwordEmployee.email}.`, mood: 'idle' }
      : { message: "Looks good! There's no email on file, so share it with them yourself.", mood: 'idle' };
  })();

  const handleSetTemporaryPassword = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!passwordEmployee) return;

    if (temporaryPassword.trim().length < 8 || temporaryPassword.length > 128) {
      toast.error('Temporary passwords must be between 8 and 128 characters.');
      return;
    }
    if (temporaryPassword !== confirmTemporaryPassword) {
      toast.error('The temporary passwords do not match.');
      return;
    }

    setIsSettingPassword(true);
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (user?.email?.trim().toLowerCase() !== ADMIN_EMAIL.toLowerCase()) {
        throw new Error('Sign in with the admin Supabase account before changing requester passwords.');
      }

      const { data, error } = await supabase.functions.invoke<{
        success: boolean;
        emailSent?: boolean;
        emailError?: string;
        recipientEmail?: string;
      }>(
        'set-requester-password',
        {
          body: {
            employeeId: passwordEmployee.id,
            temporaryPassword,
          },
        },
      );

      if (error) {
        if ('context' in error && error.context instanceof Response) {
          const errorBody = await error.context.json().catch(() => null);
          if (typeof errorBody?.error === 'string') {
            throw new Error(errorBody.error);
          }
        }
        if ('context' in error && error.context instanceof Error) {
          throw new Error(
            `Could not reach the password update function: ${error.context.message}. Confirm set-requester-password is deployed to this Supabase project.`,
          );
        }
        throw error;
      }

      if (!data?.success) throw new Error('The temporary password could not be set.');
      if (data.emailSent) {
        const emailedTo = data.recipientEmail ?? passwordEmployee.email ?? 'the requester';
        toast.success(`Temporary password set and emailed to ${emailedTo}.`);
        setPasswordEmailedTo(emailedTo);
        queryClient.invalidateQueries({ queryKey: ['password-change-requests'] });
        window.setTimeout(closePasswordDialog, 1800);
        return;
      } else {
        toast.warning(
          `Temporary password set, but the email was not sent${data.emailError ? ` (${data.emailError})` : ''}. Share the password with the requester securely.`,
          { duration: 10000 },
        );
      }
      queryClient.invalidateQueries({ queryKey: ['password-change-requests'] });
      closePasswordDialog();
    } catch (error) {
      console.error('Requester password update failed:', error);
      toast.error(error instanceof Error ? error.message : 'Unable to update requester password.');
    } finally {
      setIsSettingPassword(false);
    }
  };

  if (isCheckingAccess) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="container mx-auto px-4 py-10 sm:px-6 lg:px-8" role="status">
          Checking admin access...
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container mx-auto px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold">Requester Account Management</h1>
            <p className="text-sm text-muted-foreground">
              Edit requester accounts and employee details. Deletion requires a signed-in Supabase admin account.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => navigate('/admin')}>
            <ArrowLeft className="h-4 w-4" />
            Back to Admin
          </Button>
        </div>

        <div className="mb-6 flex items-center overflow-hidden rounded-2xl border border-primary/20 bg-primary/5 p-4 sm:p-5 animate-fade-in">
          <RequestMascot
            svgClassName="w-20 sm:w-24"
            bubbleSide="right"
            mood={isEmployeesLoading ? 'working' : 'idle'}
            message={reqiMessage}
          />
        </div>

        <Card className="shadow-card overflow-hidden border-t-4 border-t-primary">
          <CardHeader>
            <CardTitle className="font-display text-xl">Requester Accounts</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search requester by name, email, branch, or employee ID..."
                value={employeeSearchQuery}
                onChange={(e) => setEmployeeSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
            {isEmployeesError ? (
              <p className="text-sm text-destructive" role="alert">
                Unable to load requester accounts: {employeesError.message}
              </p>
            ) : null}

            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Employee ID</TableHead>
                    <TableHead>Branch</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredEmployees.map((employee) => (
                    <TableRow key={employee.id}>
                      <TableCell>
                        <span className="block">{employee.full_name}</span>
                        {pendingPasswordRequest.has(employee.id) ? (
                          <span className="mt-1 flex flex-wrap items-center gap-1.5 animate-fade-in">
                            <span
                              className="inline-flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-[11px] font-semibold text-accent-foreground"
                              title={`Requested ${format(new Date(pendingPasswordRequest.get(employee.id)!.requested_at), 'MMM d, yyyy h:mm a')}`}
                            >
                              <KeyRound className="h-3 w-3" />
                              Password change requested
                            </span>
                            <button
                              type="button"
                              className="rounded-full border border-destructive/40 px-2 py-0.5 text-[11px] font-semibold text-destructive transition-colors hover:bg-destructive hover:text-destructive-foreground"
                              onClick={() => setRequestToReject(pendingPasswordRequest.get(employee.id)!)}
                            >
                              Reject
                            </button>
                          </span>
                        ) : null}
                      </TableCell>
                      <TableCell>{employee.employee_id}</TableCell>
                      <TableCell>{employee.branch}</TableCell>
                      <TableCell>{employee.email ?? 'No email'}</TableCell>
                      <TableCell className="flex flex-wrap gap-2">
                        <Button size="sm" variant="ghost" className="action-btn action-btn-eye" onClick={() => openEmployeeViewer(employee)}>
                          <Eye className="mr-1 h-4 w-4" />
                          View
                        </Button>
                        <Button size="sm" variant="outline" className="action-btn action-btn-key" onClick={() => openPasswordDialog(employee)}>
                          <KeyRound className="mr-1 h-4 w-4" />
                          Set password
                        </Button>
                        <Button size="sm" className="action-btn action-btn-pencil" onClick={() => openEmployeeEditor(employee)}>
                          <Pencil className="mr-1 h-4 w-4" />
                          Edit
                        </Button>
                        <Button size="sm" variant="destructive" className="action-btn action-btn-trash" onClick={() => openDeleteEmployeeDialog(employee)}>
                          <Trash2 className="mr-1 h-4 w-4" />
                          Delete
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                  {filteredEmployees.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="py-6 text-center text-sm text-muted-foreground">
                        {isEmployeesLoading ? (
                          'Loading requester accounts...'
                        ) : (
                          <div className="flex flex-col items-center gap-2">
                            <RequestMascot hideBubble svgClassName="w-16" message="No requester accounts found." />
                            No requester accounts found.
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  ) : null}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        <Dialog open={Boolean(selectedEmployee) && !isDeleteDialogOpen} onOpenChange={(open) => !open && closeEmployeeEditor()}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{dialogMode === 'view' ? 'View requester account' : 'Edit requester account'}</DialogTitle>
              <DialogDescription>
                {dialogMode === 'view'
                  ? 'Review requester account details.'
                  : 'Update the requester name, employee ID, branch, or email.'}
              </DialogDescription>
            </DialogHeader>
            {selectedEmployee ? (
              <div
                key={`${selectedEmployee.id}-${dialogMode}`}
                className="reqi-slide-in flex items-center overflow-hidden rounded-xl border border-primary/20 bg-primary/5 px-3 py-2"
              >
                <RequestMascot
                  svgClassName="w-14"
                  bubbleSide="right"
                  mood={dialogMode === 'edit' ? 'working' : 'idle'}
                  message={
                    dialogMode === 'edit'
                      ? `Editing ${firstNameOf(selectedEmployee.full_name)}'s details. Don't forget to save!`
                      : `Here's ${firstNameOf(selectedEmployee.full_name)}'s account. Need a change? Click Edit.`
                  }
                />
              </div>
            ) : null}
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="requester-account-name">Requester Name / Username</Label>
                <Input
                  id="requester-account-name"
                  value={employeeForm.full_name}
                  disabled={dialogMode === 'view'}
                  onChange={(event) => handleEmployeeFormChange('full_name', event.target.value)}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="requester-account-id">Employee ID</Label>
                <Input
                  id="requester-account-id"
                  value={employeeForm.employee_id}
                  disabled={dialogMode === 'view'}
                  onChange={(event) => handleEmployeeFormChange('employee_id', formatEmployeeId(event.target.value))}
                  placeholder="2025-322"
                  inputMode="numeric"
                  maxLength={8}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="requester-account-branch">Branch</Label>
                <Input
                  id="requester-account-branch"
                  value={employeeForm.branch}
                  disabled={dialogMode === 'view'}
                  onChange={(event) => handleEmployeeFormChange('branch', event.target.value)}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="requester-account-email">Email</Label>
                <Input
                  id="requester-account-email"
                  type="email"
                  value={employeeForm.email}
                  disabled={dialogMode === 'view'}
                  onChange={(event) => handleEmployeeFormChange('email', event.target.value)}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={closeEmployeeEditor}>
                Close
              </Button>
              {dialogMode === 'edit' ? (
                <Button onClick={handleSaveEmployee} disabled={isSavingEmployee || !employeeForm.full_name || !employeeForm.employee_id || !employeeForm.branch}>
                  {isSavingEmployee ? 'Saving...' : 'Save changes'}
                </Button>
              ) : null}
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <ReqiConfirmDialog
          open={Boolean(requestToReject)}
          onOpenChange={(open) => {
            if (!open && !rejectPasswordRequest.isPending) {
              setRequestToReject(null);
              setRejectionReason('');
            }
          }}
          destructive
          pending={rejectPasswordRequest.isPending}
          bubble="Should I tell them it's a no for now?"
          title={`Reject ${requestToReject?.requester_name ?? 'this'}'s password change request?`}
          description="Their password stays the same. They'll see on their profile that the admin declined, along with your reason, and can ask again later."
          cancelLabel="Keep request"
          confirmLabel="Yes, reject it"
          pendingLabel="Rejecting..."
          onConfirm={() => void confirmRejectPasswordRequest()}
        >
          <div className="space-y-1.5">
            <Label htmlFor="password-reject-reason">Reason (optional)</Label>
            <Textarea
              id="password-reject-reason"
              value={rejectionReason}
              onChange={(event) => setRejectionReason(event.target.value)}
              maxLength={300}
              rows={3}
              placeholder="e.g. Please use Update password on your profile; your current password still works."
            />
            <p className="text-right text-xs text-muted-foreground">{rejectionReason.length}/300</p>
          </div>
        </ReqiConfirmDialog>

        <ReqiConfirmDialog
          open={isDeleteDialogOpen}
          onOpenChange={(open) => {
            // Cancelling closes everything instead of falling back to the account details dialog.
            if (!open && !deleteEmployee.isPending) closeEmployeeEditor();
          }}
          destructive
          pending={deleteEmployee.isPending}
          bubble="Hold on! This one is a big deal."
          title={`Delete ${selectedEmployee?.full_name ?? 'this requester'}'s account?`}
          description={`Reqi will permanently remove ${selectedEmployee?.full_name ?? 'this requester'}'s login, requester account, and every request and uploaded file they have. They won't be able to sign in again. This can't be undone.`}
          cancelLabel="Keep account"
          confirmLabel="Yes, delete account"
          pendingLabel="Deleting..."
          onConfirm={handleDeleteEmployee}
        />

        <Dialog
          open={Boolean(passwordEmployee)}
          onOpenChange={(open) => !open && !isSettingPassword && closePasswordDialog()}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Set a temporary password</DialogTitle>
              <DialogDescription>
                Set a new password for {passwordEmployee?.full_name ?? 'this requester'}. Existing passwords cannot be viewed. The temporary password will be emailed to {passwordEmployee?.email ?? 'the requester\'s registered email'}; they can change it from their profile.
              </DialogDescription>
            </DialogHeader>
            {passwordEmployee ? (
              <div
                key={passwordEmployee.id}
                className="reqi-slide-in flex items-center overflow-hidden rounded-xl border border-primary/20 bg-primary/5 px-3 py-2"
                aria-live="polite"
              >
                <RequestMascot
                  svgClassName="w-14"
                  bubbleSide="right"
                  mood={passwordReqi.mood}
                  message={passwordReqi.message}
                />
              </div>
            ) : null}
            <form onSubmit={handleSetTemporaryPassword} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="requester-temporary-password">Temporary password</Label>
                <div className="relative">
                  <Input
                    id="requester-temporary-password"
                    type={showTemporaryPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    minLength={8}
                    maxLength={128}
                    value={temporaryPassword}
                    onChange={(event) => setTemporaryPassword(event.target.value)}
                    required
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowTemporaryPassword((current) => !current)}
                    className="absolute inset-y-0 right-3 flex items-center text-muted-foreground"
                    aria-label={showTemporaryPassword ? 'Hide temporary password' : 'Show temporary password'}
                  >
                    {showTemporaryPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                  </button>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirm-requester-temporary-password">Confirm temporary password</Label>
                <Input
                  id="confirm-requester-temporary-password"
                  type={showTemporaryPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={128}
                  value={confirmTemporaryPassword}
                  onChange={(event) => setConfirmTemporaryPassword(event.target.value)}
                  required
                />
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={closePasswordDialog} disabled={isSettingPassword}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={
                    isSettingPassword ||
                    Boolean(passwordEmailedTo) ||
                    temporaryPassword.trim().length < 8 ||
                    temporaryPassword !== confirmTemporaryPassword
                  }
                >
                  {passwordEmailedTo ? 'Done!' : isSettingPassword ? 'Updating...' : 'Update password'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </main>
    </div>
  );
};

export default RequesterAccountsPage;
