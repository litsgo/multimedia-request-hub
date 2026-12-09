import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Header } from '@/components/Header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

const PasswordResetPage = () => {
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [hasRecoverySession, setHasRecoverySession] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [sessionError, setSessionError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;

    const checkRecoverySession = async () => {
      const { data: { session }, error } = await supabase.auth.getSession();
      if (!active) return;

      if (error) {
        setSessionError(error.message);
      } else if (session?.user) {
        setEmail(session.user.email ?? '');
        setHasRecoverySession(true);
      }

      setIsCheckingSession(false);
    };

    void checkRecoverySession();
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (password !== confirmPassword) {
      toast.error('The passwords do not match.');
      return;
    }

    setIsSaving(true);
    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!user) throw new Error('Your reset link has expired. Request a new one.');

      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;

      toast.success('Your password has been reset. You can now sign in.');
      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) {
        toast.error(`Password reset, but sign out failed: ${signOutError.message}`);
      }
      navigate('/', { replace: true });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to reset your password.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container mx-auto px-4 py-12 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-md">
          <Card className="shadow-card">
            <CardHeader>
              <CardTitle className="font-display text-2xl">Choose a new password</CardTitle>
              <CardDescription>
                {email
                  ? `Set a new password for ${email}.`
                  : 'Use the secure link sent to your registered email to reset your password.'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isCheckingSession ? (
                <p className="text-sm text-muted-foreground" role="status">
                  Checking reset link...
                </p>
              ) : hasRecoverySession ? (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="reset-new-password">New password</Label>
                    <Input
                      id="reset-new-password"
                      type="password"
                      autoComplete="new-password"
                      minLength={6}
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="reset-confirm-password">Confirm new password</Label>
                    <Input
                      id="reset-confirm-password"
                      type="password"
                      autoComplete="new-password"
                      minLength={6}
                      value={confirmPassword}
                      onChange={(event) => setConfirmPassword(event.target.value)}
                      required
                    />
                  </div>
                  <Button type="submit" className="w-full" disabled={isSaving}>
                    {isSaving ? 'Updating password...' : 'Update password'}
                  </Button>
                </form>
              ) : (
                <div className="space-y-4">
                  <p className="text-sm text-destructive" role="alert">
                    {sessionError || 'This reset link is invalid or expired. Request a new one.'}
                  </p>
                  <Button className="w-full" onClick={() => navigate('/', { replace: true })}>
                    Return to sign in
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
};

export default PasswordResetPage;
