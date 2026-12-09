import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Header } from '@/components/Header';
import { PasswordRecoveryDialog } from '@/components/PasswordRecoveryDialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Eye, EyeOff } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import {
  EMPLOYEE_ID_PATTERN,
  isGoogleUser,
  isValidEmployeeId,
  requiresGoogleRequesterProfile,
} from '@/lib/requester-profile';
import { saveRequesterAccount, syncRequesterAccountFromUser } from '@/lib/requester-accounts';
import { getDashboardRole } from '@/lib/dashboard-access';
import { GOOGLE_SIGNUP_STARTED_AT_KEY, isExistingGoogleAccount } from '@/lib/google-signup';

const BRANCHES = ['HO', 'MCBO', 'MBO', 'KBO', 'VBO', 'ABO', 'MFBO', 'KSBO', 'CAC', 'BLC'];

const Index = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [employeeId, setEmployeeId] = useState('');
  const [fullName, setFullName] = useState('');
  const [branch, setBranch] = useState('');
  const [position, setPosition] = useState('');
  const [loading, setLoading] = useState(false);
  const [requiresProfileCompletion, setRequiresProfileCompletion] = useState(false);
  const [isPasswordRecoveryOpen, setIsPasswordRecoveryOpen] = useState(false);
  const [authTab, setAuthTab] = useState<'login' | 'signup'>('login');
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    let active = true;

    const handleAuthRedirect = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!active) return;
      if (!session?.user) {
        sessionStorage.removeItem(GOOGLE_SIGNUP_STARTED_AT_KEY);
        return;
      }

      const signupStartedAtValue = sessionStorage.getItem(GOOGLE_SIGNUP_STARTED_AT_KEY);
      if (signupStartedAtValue !== null) {
        const signupStartedAt = Number(signupStartedAtValue);
        if (isExistingGoogleAccount(session.user.created_at, signupStartedAt)) {
          setAuthTab('signup');
          const { error } = await supabase.auth.signOut();
          if (!active) return;
          if (error) {
            toast({
              title: 'Google account already in use',
              description: 'Please sign out and use the Login tab to continue.',
              variant: 'destructive',
            });
            return;
          }

          sessionStorage.removeItem(GOOGLE_SIGNUP_STARTED_AT_KEY);
          toast({
            title: 'Google account already in use',
            description: 'This Google account already has an account. Use the Login tab to sign in.',
            variant: 'destructive',
          });
          return;
        }

        sessionStorage.removeItem(GOOGLE_SIGNUP_STARTED_AT_KEY);
      }

      const user = session.user;
      const userRole = getDashboardRole(user.email, user.user_metadata?.role);

      if (userRole === 'admin') {
        localStorage.setItem('admin:authenticated', 'true');
        navigate('/admin', { replace: true });
        return;
      }

      if (userRole === 'viewer') {
        localStorage.removeItem('admin:authenticated');
        navigate('/admin', { replace: true });
        return;
      }

      if (requiresGoogleRequesterProfile(user)) {
        setEmployeeId(user.user_metadata?.employee_id || '');
        setFullName(user.user_metadata?.full_name || user.user_metadata?.name || '');
        setBranch(user.user_metadata?.branch || '');
        setPosition(user.user_metadata?.position || '');
        setRequiresProfileCompletion(true);
        return;
      }

      try {
        const accountSynced = await syncRequesterAccountFromUser(user);
        if (isGoogleUser(user) && !accountSynced) {
          throw new Error('Your Google profile is missing an email or requester details.');
        }
      } catch (error) {
        toast({
          title: 'Unable to save requester account',
          description: error instanceof Error ? error.message : 'Please try signing in again.',
          variant: 'destructive',
        });
        return;
      }

      navigate('/requester', { replace: true });
    };

    void handleAuthRedirect();
    return () => {
      active = false;
    };
  }, [navigate, toast]);

  const handleGoogleSignIn = async (mode: 'login' | 'signup') => {
    setLoading(true);
    if (mode === 'signup') {
      sessionStorage.setItem(GOOGLE_SIGNUP_STARTED_AT_KEY, String(Date.now()));
    } else {
      sessionStorage.removeItem(GOOGLE_SIGNUP_STARTED_AT_KEY);
    }

    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/`,
      },
    });

    if (error) {
      sessionStorage.removeItem(GOOGLE_SIGNUP_STARTED_AT_KEY);
      toast({
        title: 'Google Sign In Failed',
        description: error.message,
        variant: 'destructive',
      });
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    sessionStorage.removeItem(GOOGLE_SIGNUP_STARTED_AT_KEY);

    // If username "admin" is entered, use the admin email
    const loginEmail = email === 'admin' ? 'multimediabugemco@gmail.com' : email;

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: loginEmail,
        password,
      });

      if (error) {
        toast({
          title: 'Login Failed',
          description: error.message,
          variant: 'destructive',
        });
      } else {
        const userRole = getDashboardRole(data.user?.email ?? loginEmail, data.user?.user_metadata?.role);
        if (userRole === 'requester' && data.user) {
          await syncRequesterAccountFromUser(data.user);
        }
        if (userRole === 'admin') {
          localStorage.setItem('admin:authenticated', 'true');
        } else {
          localStorage.removeItem('admin:authenticated');
        }
        toast({
          title: 'Login Successful',
          description: 'Welcome back!',
        });
        navigate(userRole === 'requester' ? '/requester' : '/admin');
      }
    } catch (error) {
      toast({
        title: 'Unable to sign in',
        description: error instanceof Error ? error.message : 'An unexpected error occurred.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    sessionStorage.removeItem(GOOGLE_SIGNUP_STARTED_AT_KEY);
    if (!isValidEmployeeId(employeeId)) {
      toast({
        title: 'Invalid Employee ID',
        description: 'Use the YYYY-BBB format, such as 2025-322.',
        variant: 'destructive',
      });
      return;
    }
    if (fullName.trim().length < 2 || !branch || position.trim().length < 2) {
      toast({
        title: 'Complete your profile',
        description: 'Enter your full name and position, and select your branch.',
        variant: 'destructive',
      });
      return;
    }
    if (password !== confirmPassword) {
      toast({
        title: 'Password Mismatch',
        description: 'Passwords do not match',
        variant: 'destructive',
      });
      return;
    }
    setLoading(true);

    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            employee_id: employeeId.trim(),
            full_name: fullName.trim(),
            branch,
            position: position.trim(),
          },
        },
      });

      if (error) {
        toast({
          title: 'Sign Up Failed',
          description: error.message,
          variant: 'destructive',
        });
      } else if (data.user) {
        if (getDashboardRole(data.user.email) === 'requester') {
          try {
            await saveRequesterAccount({
              employee_id: employeeId,
              full_name: fullName,
              branch,
              email: data.user.email ?? email,
            });
          } catch (error) {
            toast({
              title: 'Account created, but requester details were not saved',
              description: error instanceof Error ? error.message : 'Please sign in and try again.',
              variant: 'destructive',
            });
            return;
          }
        }

        toast({
          title: 'Sign Up Successful',
          description: 'Please check your email to confirm your account',
        });
        // Clear form
        setEmail('');
        setPassword('');
        setConfirmPassword('');
        setEmployeeId('');
        setFullName('');
        setBranch('');
        setPosition('');
      } else {
        toast({
          title: 'Sign Up Failed',
          description: 'The account could not be created. Please try again.',
          variant: 'destructive',
        });
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: 'An unexpected error occurred',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmployeeId = employeeId.trim();
    const trimmedFullName = fullName.trim();
    const trimmedPosition = position.trim();

    if (!isValidEmployeeId(trimmedEmployeeId)) {
      toast({
        title: 'Invalid Employee ID',
        description: 'Use the YYYY-BBB format, such as 2025-322.',
        variant: 'destructive',
      });
      return;
    }

    if (trimmedFullName.length < 2 || !branch || trimmedPosition.length < 2) {
      toast({
        title: 'Complete your profile',
        description: 'Enter your full name and position, and select your branch.',
        variant: 'destructive',
      });
      return;
    }

    setLoading(true);
    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!user?.email) throw new Error('Your signed-in account does not have an email address.');

      await saveRequesterAccount({
        employee_id: trimmedEmployeeId,
        full_name: trimmedFullName,
        branch,
        email: user.email,
      });

      const { error } = await supabase.auth.updateUser({
        data: {
          employee_id: trimmedEmployeeId,
          full_name: trimmedFullName,
          branch,
          position: trimmedPosition,
        },
      });

      if (error) throw error;

      toast({
        title: 'Profile Saved',
        description: 'Your requester details have been saved.',
      });
      navigate('/requester', { replace: true });
    } catch (error) {
      toast({
        title: 'Unable to save profile',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  if (requiresProfileCompletion) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="container mx-auto px-4 py-12 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-md">
            <Card className="shadow-card">
              <CardHeader className="text-center">
                <CardTitle className="font-display text-2xl">Complete Your Requester Profile</CardTitle>
                <CardDescription>
                  Please provide these details before continuing to your requester dashboard.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleGoogleProfileSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="google-employee-id">Employee ID</Label>
                    <Input
                      id="google-employee-id"
                      type="text"
                      placeholder="2025-322"
                      value={employeeId}
                      onChange={(event) => setEmployeeId(event.target.value)}
                      pattern={EMPLOYEE_ID_PATTERN.source}
                      title="Use the YYYY-BBB format, such as 2025-322."
                      autoComplete="off"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="google-full-name">Full Name</Label>
                    <Input
                      id="google-full-name"
                      type="text"
                      value={fullName}
                      onChange={(event) => setFullName(event.target.value)}
                      minLength={2}
                      maxLength={100}
                      autoComplete="name"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="google-branch">Branch</Label>
                    <Select value={branch} onValueChange={setBranch}>
                      <SelectTrigger id="google-branch" aria-label="Branch">
                        <SelectValue placeholder="Select your branch" />
                      </SelectTrigger>
                      <SelectContent>
                        {BRANCHES.map((branchOption) => (
                          <SelectItem key={branchOption} value={branchOption}>
                            {branchOption}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="google-position">Position</Label>
                    <Input
                      id="google-position"
                      type="text"
                      placeholder="Enter your position"
                      value={position}
                      onChange={(event) => setPosition(event.target.value)}
                      minLength={2}
                      maxLength={100}
                      required
                    />
                  </div>
                  <Button type="submit" className="w-full" disabled={loading}>
                    {loading ? 'Saving profile...' : 'Save and Continue'}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container mx-auto px-4 py-12 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-md">
          <Card className="shadow-card">
            <CardHeader className="text-center">
              <CardTitle className="font-display text-2xl">Multimedia Request Hub</CardTitle>
              <CardDescription>
                Sign in to your account or create a new one
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Tabs
                value={authTab}
                onValueChange={(value) => {
                  if (value === 'login' || value === 'signup') setAuthTab(value);
                }}
                className="w-full"
              >
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="login">Login</TabsTrigger>
                  <TabsTrigger value="signup">Sign Up</TabsTrigger>
                </TabsList>
                <TabsContent value="login">
                  <Button
                    type="button"
                    variant="outline"
                    className="mb-4 w-full gap-2"
                    disabled={loading}
                    onClick={() => handleGoogleSignIn('login')}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5">
                      <path fill="#4285F4" d="M21.35 12.24c0-.74-.07-1.45-.19-2.14H12v4.05h5.24a4.48 4.48 0 0 1-1.94 2.94v2.77h3.14c1.84-1.69 2.91-4.18 2.91-7.62Z" />
                      <path fill="#34A853" d="M12 21.77c2.62 0 4.82-.87 6.43-2.36l-3.14-2.77a6.03 6.03 0 0 1-8.98-3.17H3.09v2.86A10 10 0 0 0 12 21.77Z" />
                      <path fill="#FBBC05" d="M6.31 13.47a6 6 0 0 1 0-3.94V6.67H3.09a10 10 0 0 0 0 9.66l3.22-2.86Z" />
                      <path fill="#EA4335" d="M12 5.5c1.43 0 2.71.49 3.72 1.45l2.79-2.79A9.65 9.65 0 0 0 12 1.23a10 10 0 0 0-8.91 5.44l3.22 2.86A6 6 0 0 1 12 5.5Z" />
                    </svg>
                    Continue with Google
                  </Button>
                  <div className="mb-4 flex items-center gap-3">
                    <div className="h-px flex-1 bg-border" />
                    <span className="text-xs text-muted-foreground">OR</span>
                    <div className="h-px flex-1 bg-border" />
                  </div>
                  <form onSubmit={handleLogin} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="login-email">Email</Label>
                      <Input
                        id="login-email"
                        type="text"
                        placeholder="Enter your email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="login-password">Password</Label>
                      <div className="relative">
                        <Input
                          id="login-password"
                          type={showPassword ? 'text' : 'password'}
                          placeholder="Enter your password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          required
                          className="pr-10"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((current) => !current)}
                          className="absolute inset-y-0 right-3 flex items-center text-muted-foreground"
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                        >
                          {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                        </button>
                      </div>
                    </div>
                    <Button type="submit" className="w-full" disabled={loading}>
                      {loading ? 'Signing in...' : 'Sign In'}
                    </Button>
                  </form>
                  <Button
                    type="button"
                    variant="link"
                    className="mt-2 h-auto px-0"
                    onClick={() => setIsPasswordRecoveryOpen(true)}
                  >
                    Forgot password?
                  </Button>
                  <PasswordRecoveryDialog
                    open={isPasswordRecoveryOpen}
                    initialEmail={email}
                    onOpenChange={setIsPasswordRecoveryOpen}
                  />
                </TabsContent>
                <TabsContent value="signup">
                  <Button
                    type="button"
                    variant="outline"
                    className="mb-4 w-full gap-2"
                    disabled={loading}
                    onClick={() => handleGoogleSignIn('signup')}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5">
                      <path fill="#4285F4" d="M21.35 12.24c0-.74-.07-1.45-.19-2.14H12v4.05h5.24a4.48 4.48 0 0 1-1.94 2.94v2.77h3.14c1.84-1.69 2.91-4.18 2.91-7.62Z" />
                      <path fill="#34A853" d="M12 21.77c2.62 0 4.82-.87 6.43-2.36l-3.14-2.77a6.03 6.03 0 0 1-8.98-3.17H3.09v2.86A10 10 0 0 0 12 21.77Z" />
                      <path fill="#FBBC05" d="M6.31 13.47a6 6 0 0 1 0-3.94V6.67H3.09a10 10 0 0 0 0 9.66l3.22-2.86Z" />
                      <path fill="#EA4335" d="M12 5.5c1.43 0 2.71.49 3.72 1.45l2.79-2.79A9.65 9.65 0 0 0 12 1.23a10 10 0 0 0-8.91 5.44l3.22 2.86A6 6 0 0 1 12 5.5Z" />
                    </svg>
                    Continue with Google
                  </Button>
                  <div className="mb-4 flex items-center gap-3">
                    <div className="h-px flex-1 bg-border" />
                    <span className="text-xs text-muted-foreground">OR</span>
                    <div className="h-px flex-1 bg-border" />
                  </div>
                  <form onSubmit={handleSignUp} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="signup-email">Email</Label>
                      <Input
                        id="signup-email"
                        type="email"
                        placeholder="your@email.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="signup-employee-id">Employee ID</Label>
                      <Input
                        id="signup-employee-id"
                        type="text"
                        placeholder="2025-322"
                        value={employeeId}
                        onChange={(event) => setEmployeeId(event.target.value)}
                        pattern={EMPLOYEE_ID_PATTERN.source}
                        title="Use the YYYY-BBB format, such as 2025-322."
                        autoComplete="off"
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="full-name">Full Name</Label>
                      <Input
                        id="full-name"
                        type="text"
                        placeholder="Enter your full name"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="branch">Branch</Label>
                      <Select value={branch} onValueChange={setBranch} required>
                        <SelectTrigger>
                          <SelectValue placeholder="Select your branch" />
                        </SelectTrigger>
                        <SelectContent>
                          {BRANCHES.map((branchOption) => (
                            <SelectItem key={branchOption} value={branchOption}>
                              {branchOption}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="position">Position</Label>
                      <Input
                        id="position"
                        type="text"
                        placeholder="Enter your position"
                        value={position}
                        onChange={(e) => setPosition(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="signup-password">Password</Label>
                      <div className="relative">
                        <Input
                          id="signup-password"
                          type={showPassword ? 'text' : 'password'}
                          placeholder="Create a password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          required
                          className="pr-10"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((current) => !current)}
                          className="absolute inset-y-0 right-3 flex items-center text-muted-foreground"
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                        >
                          {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                        </button>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="confirm-password">Confirm Password</Label>
                      <div className="relative">
                        <Input
                          id="confirm-password"
                          type={showConfirmPassword ? 'text' : 'password'}
                          placeholder="Confirm your password"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          required
                          className="pr-10"
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword((current) => !current)}
                          className="absolute inset-y-0 right-3 flex items-center text-muted-foreground"
                          aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                        >
                          {showConfirmPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                        </button>
                      </div>
                    </div>
                    <Button type="submit" className="w-full" disabled={loading}>
                      {loading ? 'Creating account...' : 'Create Account'}
                    </Button>
                  </form>
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
};

export default Index;
