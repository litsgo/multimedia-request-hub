import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, ArrowLeft, Eye, EyeOff, KeyRound, Trash2 } from 'lucide-react';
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
import { supabase } from '@/integrations/supabase/client';
import { ADMIN_EMAIL, getDashboardRole } from '@/lib/dashboard-access';
import { formatEmployeeId } from '@/lib/requester-profile';

const RequesterAccountsPage = () => {
  const [employeeSearchQuery, setEmployeeSearchQuery] = useState('');
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [passwordEmployee, setPasswordEmployee] = useState<Employee | null>(null);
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

  useEffect(() => {
    let active = true;

    const checkAccess = async () => {
      try {
        const { data: { user }, error } = await supabase.auth.getUser();
        if (error) throw error;
        if (!active) return;

        const role = user
          ? getDashboardRole(user.email)
          : localStorage.getItem('admin:authenticated') === 'true'
            ? 'admin'
            : 'requester';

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
        toast.success(`Temporary password set and emailed to ${data.recipientEmail ?? passwordEmployee.email}.`);
      } else {
        toast.warning(
          `Temporary password set, but the email was not sent${data.emailError ? ` (${data.emailError})` : ''}. Share the password with the requester securely.`,
          { duration: 10000 },
        );
      }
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
                      <TableCell>{employee.full_name}</TableCell>
                      <TableCell>{employee.employee_id}</TableCell>
                      <TableCell>{employee.branch}</TableCell>
                      <TableCell>{employee.email ?? 'No email'}</TableCell>
                      <TableCell className="flex flex-wrap gap-2">
                        <Button size="sm" variant="ghost" onClick={() => openEmployeeViewer(employee)}>
                          <Eye className="mr-1 h-4 w-4" />
                          View
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => openPasswordDialog(employee)}>
                          <KeyRound className="mr-1 h-4 w-4" />
                          Set password
                        </Button>
                        <Button size="sm" onClick={() => openEmployeeEditor(employee)}>
                          Edit
                        </Button>
                        <Button size="sm" variant="destructive" onClick={() => openDeleteEmployeeDialog(employee)}>
                          <Trash2 className="mr-1 h-4 w-4" />
                          Delete
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                  {filteredEmployees.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center text-sm text-muted-foreground">
                        {isEmployeesLoading ? 'Loading requester accounts...' : 'No requester accounts found.'}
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

        <Dialog open={isDeleteDialogOpen} onOpenChange={(open) => !open && setIsDeleteDialogOpen(false)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Delete requester account</DialogTitle>
              <DialogDescription>
                This permanently deletes {selectedEmployee?.full_name ?? 'this requester account'} from Supabase Auth and requester accounts, including all associated requests and their uploaded files. This action cannot be undone.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsDeleteDialogOpen(false)}>
                Cancel
              </Button>
              <Button variant="destructive" onClick={handleDeleteEmployee} disabled={deleteEmployee.isPending}>
                {deleteEmployee.isPending ? 'Deleting...' : 'Delete account'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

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
                    temporaryPassword.trim().length < 8 ||
                    temporaryPassword !== confirmTemporaryPassword
                  }
                >
                  {isSettingPassword ? 'Updating...' : 'Update password'}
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
