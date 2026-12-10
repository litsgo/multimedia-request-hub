import { useState, useEffect } from 'react';
import { Menu, LogOut, Eye } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Header } from '@/components/Header';
import { ReqiLogoutDialog } from '@/components/ReqiLogoutDialog';
import { RequestForm } from '@/components/RequestForm';
import { RequesterSidebar } from '@/components/RequesterSidebar';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { requiresGoogleRequesterProfile } from '@/lib/requester-profile';
import { getDashboardRole } from '@/lib/dashboard-access';
import { RequestMascot } from '@/components/RequestMascot';
import { DashboardBackdrop } from '@/components/DashboardBackdrop';

const RequesterPage = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [canViewAllRequests, setCanViewAllRequests] = useState(false);
  const [firstName, setFirstName] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const { data: { user }, error } = await supabase.auth.getUser();
        if (error) throw error;

        if (!user || requiresGoogleRequesterProfile(user)) {
          navigate('/', { replace: true });
          return;
        }

        setCanViewAllRequests(getDashboardRole(user.email) === 'viewer-requester');
        const fullName = user.user_metadata?.full_name;
        setFirstName(typeof fullName === 'string' ? fullName.trim().split(/\s+/)[0] ?? '' : '');
        setCheckingAuth(false);
      } catch {
        toast.error('Unable to verify your account. Please sign in again.');
        navigate('/', { replace: true });
      }
    };
    void checkAuth();
  }, [navigate]);

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);

    try {
      await supabase.auth.signOut();
      toast.success('Logged out successfully');
      navigate('/');
    } catch (error) {
      toast.error('Error logging out');
    } finally {
      setLoggingOut(false);
    }
  };

  const handleChangePassword = async (event: React.FormEvent) => {
    event.preventDefault();

    if (newPassword.trim().length < 8 || newPassword.length > 128) {
      toast.error('Your new password must be between 8 and 128 characters.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      toast.error('The new passwords do not match.');
      return;
    }

    setIsChangingPassword(true);
    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!user?.email) throw new Error('Unable to verify your signed-in account.');

      const { error: passwordError } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: currentPassword,
      });
      if (passwordError) throw new Error('Your current password is incorrect.');

      const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });
      if (updateError) throw updateError;

      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      toast.success('Your password has been updated.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to update your password.');
    } finally {
      setIsChangingPassword(false);
    }
  };

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="container mx-auto px-4 py-10 sm:px-6 lg:px-8" role="status">
          Checking your account...
        </main>
      </div>
    );
  }

  return (
    <div className="relative isolate min-h-screen bg-background">
      <DashboardBackdrop />
      <Header />
      <main className="container mx-auto px-4 py-10 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl">
          <div className="mb-6 flex flex-col gap-4 overflow-hidden rounded-2xl border border-primary/20 bg-primary/5 p-4 sm:flex-row sm:items-center sm:p-6 animate-fade-in">
            <RequestMascot
              svgClassName="w-20 sm:w-24"
              bubbleSide="right"
              message={`Welcome${firstName ? `, ${firstName}` : ''}! I'm Reqi. Need a poster, video, or post? Send me your request below!`}
            />
          </div>

          <div className="flex justify-between items-center mb-6">
            <h1 className="text-2xl font-bold">Requester Dashboard</h1>
            <div className="flex flex-wrap justify-end gap-2">
              {canViewAllRequests ? (
                <Button
                  size="sm"
                  onClick={() => navigate('/admin')}
                  className="flex items-center gap-2"
                >
                  <Eye className="h-4 w-4" />
                  View All Requests
                </Button>
              ) : null}
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSidebarOpen(true)}
                className="flex items-center gap-2"
              >
                <Menu className="h-4 w-4" />
                My Requests
              </Button>
              <ReqiLogoutDialog audience="requester" onConfirm={handleLogout}>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={loggingOut}
                  className="flex items-center gap-2"
                >
                  <LogOut className="h-4 w-4" />
                  {loggingOut ? 'Logging out...' : 'Logout'}
                </Button>
              </ReqiLogoutDialog>
            </div>
          </div>

          <Card className="mb-6 shadow-card">
            <CardHeader>
              <CardTitle className="font-display text-xl">Requester Profile</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleChangePassword} className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Change your password by confirming your current password. New passwords must be 8 to 128 characters.
                </p>
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="space-y-2">
                    <Label htmlFor="requester-current-password">Current password</Label>
                    <Input
                      id="requester-current-password"
                      type="password"
                      autoComplete="current-password"
                      value={currentPassword}
                      onChange={(event) => setCurrentPassword(event.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="requester-new-password">New password</Label>
                    <Input
                      id="requester-new-password"
                      type="password"
                      autoComplete="new-password"
                      minLength={8}
                      maxLength={128}
                      value={newPassword}
                      onChange={(event) => setNewPassword(event.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="requester-confirm-new-password">Confirm new password</Label>
                    <Input
                      id="requester-confirm-new-password"
                      type="password"
                      autoComplete="new-password"
                      minLength={8}
                      maxLength={128}
                      value={confirmNewPassword}
                      onChange={(event) => setConfirmNewPassword(event.target.value)}
                      required
                    />
                  </div>
                </div>
                <Button
                  type="submit"
                  disabled={
                    isChangingPassword ||
                    !currentPassword ||
                    newPassword.trim().length < 8 ||
                    newPassword !== confirmNewPassword
                  }
                >
                  {isChangingPassword ? 'Updating password...' : 'Update password'}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="shadow-card overflow-hidden border-t-4 border-t-primary">
            <CardHeader>
              <CardTitle className="font-display text-2xl">Create New Request</CardTitle>
            </CardHeader>
            <CardContent>
              <RequestForm />
            </CardContent>
          </Card>
        </div>
      </main>

      <RequesterSidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />
    </div>
  );
};

export default RequesterPage;
