import { useState, useEffect } from 'react';
import { Menu, LogOut, Eye, UserRound } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Header } from '@/components/Header';
import { ReqiLogoutDialog } from '@/components/ReqiLogoutDialog';
import { RequestForm } from '@/components/RequestForm';
import { RequesterSidebar } from '@/components/RequesterSidebar';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { requiresGoogleRequesterProfile } from '@/lib/requester-profile';
import { getDashboardRole } from '@/lib/dashboard-access';
import { RequestMascot } from '@/components/RequestMascot';
import { DashboardBackdrop } from '@/components/DashboardBackdrop';

const RequesterPage = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [canViewAllRequests, setCanViewAllRequests] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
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
        const avatar = user.user_metadata?.avatar_url;
        setAvatarUrl(typeof avatar === 'string' ? avatar : null);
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
                onClick={() => navigate('/profile')}
                className="flex items-center gap-2"
              >
                {avatarUrl ? (
                  <img src={avatarUrl} alt="" className="h-5 w-5 rounded-full object-cover ring-2 ring-accent" />
                ) : (
                  <UserRound className="h-4 w-4" />
                )}
                My Profile
              </Button>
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
