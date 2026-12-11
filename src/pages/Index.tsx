import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Header } from '@/components/Header';
import { MarketingBackdrop } from '@/components/MarketingBackdrop';
import { BuildingBackdrop } from '@/components/BuildingBackdrop';
import { Footer } from '@/components/Footer';
import { RequestFlowAnimation } from '@/components/RequestFlowAnimation';
import { RequestMascot } from '@/components/RequestMascot';
import { TermsAgreement } from '@/components/TermsAgreement';
import { ReqiConfirmDialog } from '@/components/ReqiConfirmDialog';
import { TERMS_VERSION } from '@/lib/terms';
import { BRANCHES } from '@/lib/branches';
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
  formatEmployeeId,
  isGoogleUser,
  isValidEmployeeId,
  requiresGoogleRequesterProfile,
} from '@/lib/requester-profile';
import { saveRequesterAccount, syncRequesterAccountFromUser } from '@/lib/requester-accounts';
import { getDashboardRole, isRequesterRole } from '@/lib/dashboard-access';
import {
  classifyLoginError,
  describeAuthLinkError,
  describeLoginError,
  diagnoseLoginError,
  reqiLoginReaction,
  type LoginErrorDiagnosis,
} from '@/lib/login-errors';
import { LoginFieldError } from '@/components/LoginFieldError';
import { cn } from '@/lib/utils';
import { ToastAction } from '@/components/ui/toast';


const Index = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [confirmSignUpOpen, setConfirmSignUpOpen] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [employeeId, setEmployeeId] = useState('');
  const [fullName, setFullName] = useState('');
  const [branch, setBranch] = useState('');
  const [position, setPosition] = useState('');
  const [loading, setLoading] = useState(false);
  const [requiresProfileCompletion, setRequiresProfileCompletion] = useState(false);
  const [authTab, setAuthTab] = useState<'login' | 'signup'>('login');
  // Last failed sign-in: which field is wrong, plus an id so each attempt replays the shake.
  const [loginIssue, setLoginIssue] = useState<(LoginErrorDiagnosis & { attempt: number }) | null>(null);
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    let active = true;

    const handleAuthRedirect = async () => {
      const linkError = describeAuthLinkError(window.location);
      if (linkError) {
        toast({ title: 'Email link problem', description: linkError, variant: 'destructive' });
        window.history.replaceState(null, '', window.location.pathname);
      }

      // Links like "/?login=requester@example.com" (temporary password email) should
      // show the login form for that requester, even if someone else is signed in here.
      const loginEmailParam = new URLSearchParams(window.location.search).get('login')?.trim();
      if (loginEmailParam) {
        window.history.replaceState(null, '', window.location.pathname);
        setEmail(loginEmailParam);
        setAuthTab('login');
      }

      const { data: { session } } = await supabase.auth.getSession();
      if (!active) return;
      if (!session?.user) return;
      if (loginEmailParam && session.user.email?.trim().toLowerCase() !== loginEmailParam.toLowerCase()) {
        await supabase.auth.signOut();
        return;
      }

      const user = session.user;
      const userRole = getDashboardRole(user.email);

      if (userRole === 'admin') {
        navigate('/admin', { replace: true });
        return;
      }

      if (userRole === 'viewer') {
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

  const emailHasIssue = loginIssue?.field === 'email' || loginIssue?.field === 'both';
  const passwordHasIssue = loginIssue?.field === 'password' || loginIssue?.field === 'both';

  const handleResendConfirmation = async (resendEmail: string) => {
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: resendEmail,
      options: { emailRedirectTo: window.location.origin },
    });
    toast(
      error
        ? { title: 'Could not resend the email', description: await describeLoginError(error, resendEmail), variant: 'destructive' }
        : {
            title: 'Confirmation email sent',
            description: `Open the newest email sent to ${resendEmail} and click its link. Older links no longer work.`,
          },
    );
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    // If username "admin" is entered, use the admin email
    const loginEmail = email === 'admin' ? 'multimediabugemco@gmail.com' : email;

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: loginEmail,
        password,
      });

      if (error) {
        const diagnosis = await diagnoseLoginError(error, loginEmail);
        setLoginIssue({ ...diagnosis, attempt: Date.now() });
        const unconfirmed = classifyLoginError(error) === 'email_not_confirmed';
        // Field errors are shown on the form by Reqi; the toast covers the rest (and the resend action).
        if (diagnosis.field === null || unconfirmed) {
          toast({
            title: 'Login Failed',
            description: diagnosis.message,
            variant: 'destructive',
            action: unconfirmed ? (
              <ToastAction altText="Resend confirmation email" onClick={() => void handleResendConfirmation(loginEmail)}>
                Resend email
              </ToastAction>
            ) : undefined,
          });
        }
      } else {
        setLoginIssue(null);
        const userRole = getDashboardRole(data.user?.email ?? loginEmail);
        if (isRequesterRole(userRole) && data.user) {
          await syncRequesterAccountFromUser(data.user);
        }
        toast({
          title: 'Login Successful',
          description: 'Welcome back!',
        });
        navigate(isRequesterRole(userRole) ? '/requester' : '/admin');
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
    if (!acceptedTerms) {
      toast({
        title: 'Please accept the Terms and Conditions',
        description: 'Read the Terms and Conditions to the end, then tick the box to create your account.',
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
      // The auth.users sync trigger rejects an Employee ID that already belongs to a
      // different email, but Supabase only reports "Database error saving new user".
      // Check first so the requester sees the real reason.
      const { data: existingEmployee } = await supabase
        .from('employees')
        .select('email')
        .eq('employee_id', employeeId.trim())
        .maybeSingle();
      const existingEmail = existingEmployee?.email?.trim().toLowerCase();
      if (existingEmail && existingEmail !== email.trim().toLowerCase()) {
        toast({
          title: 'Employee ID already registered',
          description:
            'This Employee ID is already linked to another email address. Sign in with that email, or contact the multimedia admin if this is your ID.',
          variant: 'destructive',
        });
        return;
      }

      // Everything checks out; Reqi asks the requester to confirm their details first.
      setConfirmSignUpOpen(true);
    } catch {
      toast({
        title: 'Error',
        description: 'Unable to check your details. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  // Runs after the requester confirms their details in Reqi's dialog.
  const createAccount = async () => {
    setLoading(true);

    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: window.location.origin,
          data: {
            employee_id: employeeId.trim(),
            full_name: fullName.trim(),
            branch,
            position: position.trim(),
            // Proof of consent under the Data Privacy Act: which terms were accepted, and when.
            terms_version: TERMS_VERSION,
            terms_accepted_at: new Date().toISOString(),
          },
        },
      });

      if (error) {
        toast({
          title: 'Sign Up Failed',
          description: /database error saving new user/i.test(error.message)
            ? 'Your account could not be linked to your requester details. Check that your Employee ID and email are correct, or contact the multimedia admin.'
            : /email rate limit exceeded/i.test(error.message)
              ? 'Too many confirmation emails have been sent recently. Please wait a while and try again, or contact the multimedia admin.'
              : error.message,
          variant: 'destructive',
        });
      } else if (data.user) {
        if (isRequesterRole(getDashboardRole(data.user.email))) {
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
        setAcceptedTerms(false);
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
      setConfirmSignUpOpen(false);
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
            <Card className="shadow-card overflow-hidden border-t-4 border-t-primary">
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
                      onChange={(event) => setEmployeeId(formatEmployeeId(event.target.value))}
                      inputMode="numeric"
                      maxLength={8}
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
    <div className="relative isolate flex min-h-screen flex-col bg-background">
      <BuildingBackdrop />
      <Header />
      <main className="relative isolate container mx-auto flex-1 px-4 py-12 sm:px-6 lg:px-8">
        <MarketingBackdrop />
        <div className="mx-auto max-w-4xl">
          <div className="mx-auto mb-8 max-w-md text-center animate-fade-in">
            <p className="mb-1 text-xs font-semibold uppercase tracking-[0.2em] text-primary">
              Request &middot; Create &middot; Deliver
            </p>
            <h2 className="mb-6 font-display text-2xl font-bold text-foreground sm:text-3xl">
              Your marketing visuals, <span className="text-primary">on request</span>
            </h2>
            <RequestFlowAnimation />
          </div>
          <div className="flex flex-col items-center gap-4 md:flex-row md:items-center md:justify-center md:gap-8">
            <RequestMascot
              key={loginIssue?.attempt ?? 'welcome'}
              className="w-36 shrink-0 animate-fade-in md:w-56 lg:w-64"
              mood={loginIssue ? 'oops' : 'idle'}
              message={loginIssue ? reqiLoginReaction(loginIssue) : "Hi, I'm Reqi! Sign in and tell me what you need."}
            />
            <Card className="w-full max-w-md shadow-card overflow-hidden border-t-4 border-t-primary animate-fade-in">
            <CardHeader className="text-center">
              <CardTitle className="font-display text-2xl text-primary">Multimedia Request Hub</CardTitle>
              <CardDescription>
                Sign in to your account or create a new one
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Tabs
                value={authTab}
                onValueChange={(value) => {
                  if (value === 'login' || value === 'signup') setAuthTab(value);
                  setLoginIssue(null);
                }}
                className="w-full"
              >
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="login">Login</TabsTrigger>
                  <TabsTrigger value="signup">Sign Up</TabsTrigger>
                </TabsList>
                <TabsContent value="login">
                  <form onSubmit={handleLogin} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="login-email" className={cn(emailHasIssue && 'text-destructive')}>Email</Label>
                      <div key={`email-${emailHasIssue ? loginIssue?.attempt : 'ok'}`} className={cn(emailHasIssue && 'field-shake')}>
                        <Input
                          id="login-email"
                          type="text"
                          placeholder="Enter your email"
                          value={email}
                          onChange={(e) => {
                            setEmail(e.target.value);
                            if (emailHasIssue) setLoginIssue(null);
                          }}
                          required
                          aria-invalid={emailHasIssue}
                          aria-describedby={loginIssue?.field === 'email' ? 'login-email-error' : undefined}
                          className={cn(emailHasIssue && 'border-destructive focus-visible:ring-destructive')}
                        />
                      </div>
                      {loginIssue?.field === 'email' ? <LoginFieldError id="login-email-error" message={loginIssue.message} /> : null}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="login-password" className={cn(passwordHasIssue && 'text-destructive')}>Password</Label>
                      <div
                        key={`password-${passwordHasIssue ? loginIssue?.attempt : 'ok'}`}
                        className={cn('relative', passwordHasIssue && 'field-shake')}
                      >
                        <Input
                          id="login-password"
                          type={showPassword ? 'text' : 'password'}
                          placeholder="Enter your password"
                          value={password}
                          onChange={(e) => {
                            setPassword(e.target.value);
                            if (passwordHasIssue) setLoginIssue(null);
                          }}
                          required
                          aria-invalid={passwordHasIssue}
                          aria-describedby={passwordHasIssue ? 'login-password-error' : undefined}
                          className={cn('pr-10', passwordHasIssue && 'border-destructive focus-visible:ring-destructive')}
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
                      {passwordHasIssue && loginIssue ? (
                        <LoginFieldError id="login-password-error" message={loginIssue.message} />
                      ) : null}
                    </div>
                    <Button type="submit" className="w-full" disabled={loading}>
                      {loading ? 'Signing in...' : 'Sign In'}
                    </Button>
                  </form>
                </TabsContent>
                <TabsContent value="signup">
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
                        onChange={(event) => setEmployeeId(formatEmployeeId(event.target.value))}
                        inputMode="numeric"
                        maxLength={8}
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
                    <TermsAgreement checked={acceptedTerms} onCheckedChange={setAcceptedTerms} />
                    <Button type="submit" className="w-full" disabled={loading || !acceptedTerms}>
                      {loading && !confirmSignUpOpen ? 'Checking your details...' : 'Create Account'}
                    </Button>
                    <ReqiConfirmDialog
                      open={confirmSignUpOpen}
                      onOpenChange={(open) => {
                        if (!open && !loading) setConfirmSignUpOpen(false);
                      }}
                      pending={loading}
                      bubble="Before I create your account, are these details correct?"
                      title="Confirm your details"
                      description={
                        <span className="block space-y-3 text-left">
                          <span className="block divide-y rounded-lg border bg-muted/40 text-sm text-foreground">
                            {[
                              ['Email', email.trim()],
                              ['Employee ID', employeeId.trim()],
                              ['Full Name', fullName.trim()],
                              ['Branch', branch],
                              ['Position', position.trim()],
                            ].map(([label, value]) => (
                              <span key={label} className="flex justify-between gap-3 px-3 py-2">
                                <span className="text-muted-foreground">{label}</span>
                                <span className="break-all text-right font-semibold">{value}</span>
                              </span>
                            ))}
                          </span>
                          <span className="block text-center">
                            We'll send a confirmation link to <strong className="text-foreground">{email.trim()}</strong>, so make
                            sure it's an address you can open.
                          </span>
                        </span>
                      }
                      cancelLabel="Let me fix something"
                      confirmLabel="Yes, create my account"
                      pendingLabel="Creating account..."
                      onConfirm={() => void createAccount()}
                    />
                  </form>
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default Index;
