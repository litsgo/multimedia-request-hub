import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { ArrowLeft, Camera, KeyRound, Loader2, Lock, Save, Send } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Header } from '@/components/Header';
import { DashboardBackdrop } from '@/components/DashboardBackdrop';
import { RequestMascot } from '@/components/RequestMascot';
import { ReqiConfirmDialog } from '@/components/ReqiConfirmDialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { useMyPasswordChangeRequest, useRequestPasswordChange } from '@/hooks/usePasswordChangeRequests';
import { BRANCHES } from '@/lib/branches';
import { getDashboardRole, isRequesterRole } from '@/lib/dashboard-access';
import { AVATAR_ACCEPTED_TYPES, removeAvatar, uploadAvatar } from '@/lib/avatar';

type ProfileDetails = { fullName: string; branch: string; position: string };

function initialsOf(name: string): string {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join('') || '?';
}

const ProfilePage = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [email, setEmail] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [memberSince, setMemberSince] = useState<string | null>(null);
  const [saved, setSaved] = useState<ProfileDetails>({ fullName: '', branch: '', position: '' });
  const [form, setForm] = useState<ProfileDetails>({ fullName: '', branch: '', position: '' });
  const [isSaving, setIsSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [isUpdatingAvatar, setIsUpdatingAvatar] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [askAdminOpen, setAskAdminOpen] = useState(false);

  const { data: myPasswordRequest } = useMyPasswordChangeRequest();
  const requestPasswordChange = useRequestPasswordChange();

  useEffect(() => {
    const load = async () => {
      const { data: { user }, error } = await supabase.auth.getUser();
      if (error || !user?.email) {
        navigate('/', { replace: true });
        return;
      }
      // The profile page is for requesters; dashboard-only accounts go back to the dashboard.
      if (!isRequesterRole(getDashboardRole(user.email))) {
        navigate('/admin', { replace: true });
        return;
      }

      const metadata = user.user_metadata ?? {};
      const details = {
        fullName: typeof metadata.full_name === 'string' ? metadata.full_name : '',
        branch: typeof metadata.branch === 'string' ? metadata.branch : '',
        position: typeof metadata.position === 'string' ? metadata.position : '',
      };
      setEmail(user.email);
      setAvatarUrl(typeof metadata.avatar_url === 'string' ? metadata.avatar_url : null);
      setEmployeeId(typeof metadata.employee_id === 'string' ? metadata.employee_id : '');
      setMemberSince(user.created_at ?? null);
      setSaved(details);
      setForm(details);
      setCheckingAuth(false);
    };
    void load();
  }, [navigate]);

  useEffect(() => {
    if (!justSaved) return;
    const timer = window.setTimeout(() => setJustSaved(false), 2400);
    return () => window.clearTimeout(timer);
  }, [justSaved]);

  const firstName = saved.fullName.trim().split(/\s+/)[0] || 'there';
  const hasChanges =
    form.fullName.trim() !== saved.fullName.trim() || form.branch !== saved.branch || form.position.trim() !== saved.position.trim();
  const detailsValid = form.fullName.trim().length >= 2 && Boolean(form.branch) && form.position.trim().length >= 2;
  const passwordPending = myPasswordRequest?.status === 'pending';

  const handleSaveDetails = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!detailsValid) {
      toast.error('Enter your full name and position, and choose your branch.');
      return;
    }

    setIsSaving(true);
    try {
      const details = { fullName: form.fullName.trim(), branch: form.branch, position: form.position.trim() };
      // Updating the account details also updates the requester record (database trigger).
      const { error: metadataError } = await supabase.auth.updateUser({
        data: { full_name: details.fullName, branch: details.branch, position: details.position },
      });
      if (metadataError) throw metadataError;

      // Older accounts may lack the details the trigger needs, so update the record directly too.
      const { error: employeeError } = await supabase
        .from('employees')
        .update({ full_name: details.fullName, branch: details.branch })
        .ilike('email', email.replace(/[\\%_]/g, '\\$&'));
      if (employeeError) throw employeeError;

      setSaved(details);
      setForm(details);
      setJustSaved(true);
      queryClient.invalidateQueries({ queryKey: ['employees'] });
      queryClient.invalidateQueries({ queryKey: ['user-requests'] });
      toast.success('Your profile has been updated.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to update your profile.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleAvatarSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = ''; // allow choosing the same file again later
    if (!file) return;

    setIsUpdatingAvatar(true);
    try {
      setAvatarUrl(await uploadAvatar(file));
      setJustSaved(true);
      toast.success('Your display picture has been updated.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to update your picture.');
    } finally {
      setIsUpdatingAvatar(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setIsUpdatingAvatar(true);
    try {
      await removeAvatar();
      setAvatarUrl(null);
      toast.success('Your display picture has been removed.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to remove your picture.');
    } finally {
      setIsUpdatingAvatar(false);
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
      const { error: passwordError } = await supabase.auth.signInWithPassword({ email, password: currentPassword });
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

  const handleAskAdmin = async () => {
    try {
      const result = await requestPasswordChange.mutateAsync();
      if (result.alreadyPending) {
        toast.info('You already asked the admin. Reqi will keep reminding them!');
      } else if (result.emailSent === false) {
        toast.success('Request sent! The admin will see it on their dashboard.');
      } else {
        toast.success('Request sent! Reqi notified the admin.');
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to send your request.');
    } finally {
      setAskAdminOpen(false);
    }
  };

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="container mx-auto px-4 py-10 sm:px-6 lg:px-8" role="status">
          Loading your profile...
        </main>
      </div>
    );
  }

  const reqiMessage = justSaved
    ? avatarUrl
      ? 'Looking good! Your profile is up to date.'
      : 'Saved! Your profile is up to date.'
    : passwordPending
      ? "I've asked the admin to change your password. Watch your email for a temporary one!"
      : myPasswordRequest?.status === 'rejected'
        ? "The admin declined your password change request. Check the note below, and ask again if you still need help."
      : `Hi ${firstName}! This is your profile. Keep your details up to date so the team knows who to reach.`;

  return (
    <div className="relative isolate min-h-screen bg-background">
      <DashboardBackdrop />
      <Header />
      <main className="container mx-auto px-4 py-10 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl space-y-6">
          <div className="flex items-center justify-between gap-3">
            <h1 className="font-display text-2xl font-bold">My Profile</h1>
            <Button variant="outline" size="sm" className="gap-2" onClick={() => navigate('/requester')}>
              <ArrowLeft className="h-4 w-4" />
              Back to dashboard
            </Button>
          </div>

          <div className="flex items-center overflow-hidden rounded-2xl border border-primary/20 bg-primary/5 p-4 sm:p-5 animate-fade-in">
            <RequestMascot
              svgClassName="w-20 sm:w-24"
              bubbleSide="right"
              mood={justSaved ? 'celebrate' : 'idle'}
              message={reqiMessage}
            />
          </div>

          <Card className="shadow-card overflow-hidden border-t-4 border-t-primary animate-fade-in">
            <CardHeader className="flex flex-row items-center gap-4 space-y-0">
              <div className="relative shrink-0">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={`${saved.fullName || 'Your'} display picture`}
                    className="h-20 w-20 rounded-full object-cover ring-4 ring-accent animate-fade-in"
                  />
                ) : (
                  <div
                    className="flex h-20 w-20 items-center justify-center rounded-full bg-primary font-display text-2xl font-bold text-primary-foreground ring-4 ring-accent"
                    aria-hidden="true"
                  >
                    {initialsOf(saved.fullName || email)}
                  </div>
                )}
                {isUpdatingAvatar ? (
                  <div className="absolute inset-0 flex items-center justify-center rounded-full bg-background/70">
                    <Loader2 className="h-6 w-6 animate-spin text-primary" />
                  </div>
                ) : null}
                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  disabled={isUpdatingAvatar}
                  className="action-btn absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full border-2 border-card bg-accent text-accent-foreground shadow-md hover:bg-accent/90 disabled:opacity-60"
                  aria-label={avatarUrl ? 'Change display picture' : 'Upload a display picture'}
                  title={avatarUrl ? 'Change display picture' : 'Upload a display picture'}
                >
                  <Camera className="h-4 w-4" />
                </button>
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept={AVATAR_ACCEPTED_TYPES.join(',')}
                  className="hidden"
                  onChange={(event) => void handleAvatarSelected(event)}
                />
              </div>
              <div className="min-w-0">
                <CardTitle className="font-display text-xl">{saved.fullName || 'Requester'}</CardTitle>
                <CardDescription className="break-all">{email}</CardDescription>
                <p className="mt-1 text-xs text-muted-foreground">
                  {[saved.position, saved.branch].filter(Boolean).join(' · ')}
                  {memberSince ? ` · Member since ${format(new Date(memberSince), 'MMMM yyyy')}` : ''}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                  <button
                    type="button"
                    className="font-semibold text-primary hover:underline disabled:opacity-60"
                    onClick={() => avatarInputRef.current?.click()}
                    disabled={isUpdatingAvatar}
                  >
                    {avatarUrl ? 'Change photo' : 'Upload a photo'}
                  </button>
                  {avatarUrl ? (
                    <button
                      type="button"
                      className="font-semibold text-destructive hover:underline disabled:opacity-60"
                      onClick={() => void handleRemoveAvatar()}
                      disabled={isUpdatingAvatar}
                    >
                      Remove photo
                    </button>
                  ) : null}
                  <span className="text-muted-foreground">JPG, PNG, WebP or GIF, up to 5 MB</span>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveDetails} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="profile-email" className="flex items-center gap-1.5">
                      Email <Lock className="h-3 w-3 text-muted-foreground" aria-hidden="true" />
                    </Label>
                    <Input id="profile-email" value={email} disabled />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="profile-employee-id" className="flex items-center gap-1.5">
                      Employee ID <Lock className="h-3 w-3 text-muted-foreground" aria-hidden="true" />
                    </Label>
                    <Input id="profile-employee-id" value={employeeId || 'Not set'} disabled />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="profile-full-name">Full Name</Label>
                    <Input
                      id="profile-full-name"
                      value={form.fullName}
                      onChange={(event) => setForm((current) => ({ ...current, fullName: event.target.value }))}
                      maxLength={100}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="profile-branch">Branch</Label>
                    <Select value={form.branch} onValueChange={(branch) => setForm((current) => ({ ...current, branch }))}>
                      <SelectTrigger id="profile-branch">
                        <SelectValue placeholder="Select your branch" />
                      </SelectTrigger>
                      <SelectContent>
                        {BRANCHES.map((branch) => (
                          <SelectItem key={branch} value={branch}>
                            {branch}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="profile-position">Position</Label>
                    <Input
                      id="profile-position"
                      value={form.position}
                      onChange={(event) => setForm((current) => ({ ...current, position: event.target.value }))}
                      maxLength={100}
                      required
                    />
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  Your email and Employee ID link your account to your requests. To change them, contact the multimedia admin.
                </p>
                <div className="flex flex-wrap justify-end gap-2">
                  <Button type="button" variant="outline" disabled={!hasChanges || isSaving} onClick={() => setForm(saved)}>
                    Undo changes
                  </Button>
                  <Button type="submit" className="gap-2" disabled={!hasChanges || !detailsValid || isSaving}>
                    <Save className="h-4 w-4" />
                    {isSaving ? 'Saving...' : 'Save changes'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card className="shadow-card overflow-hidden border-t-4 border-t-primary animate-fade-in">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 font-display text-xl">
                <KeyRound className="h-5 w-5 text-primary" />
                Password
              </CardTitle>
              <CardDescription>Change your password by confirming your current one. New passwords must be 8 to 128 characters.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <form onSubmit={handleChangePassword} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="space-y-2">
                    <Label htmlFor="profile-current-password">Current password</Label>
                    <Input
                      id="profile-current-password"
                      type="password"
                      autoComplete="current-password"
                      value={currentPassword}
                      onChange={(event) => setCurrentPassword(event.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="profile-new-password">New password</Label>
                    <Input
                      id="profile-new-password"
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
                    <Label htmlFor="profile-confirm-new-password">Confirm new password</Label>
                    <Input
                      id="profile-confirm-new-password"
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
                  disabled={isChangingPassword || !currentPassword || newPassword.trim().length < 8 || newPassword !== confirmNewPassword}
                >
                  {isChangingPassword ? 'Updating password...' : 'Update password'}
                </Button>
              </form>

              <div className="rounded-xl border border-dashed border-primary/40 bg-primary/5 p-4">
                <p className="font-semibold">Forgot your current password?</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Ask the admin to change it. They'll set a temporary password and Reqi will email it to {email}.
                </p>
                {myPasswordRequest?.status === 'rejected' ? (
                  <div className="mt-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm animate-fade-in">
                    <p className="font-medium text-destructive">
                      The admin declined your password change request
                      {myPasswordRequest.resolved_at ? ` on ${format(new Date(myPasswordRequest.resolved_at), 'MMM d, yyyy')}` : ''}.
                    </p>
                    {myPasswordRequest.rejection_reason ? (
                      <p className="mt-1 break-words text-foreground">
                        <span className="font-semibold">Reason:</span> {myPasswordRequest.rejection_reason}
                      </p>
                    ) : null}
                    <p className="mt-1 text-xs text-muted-foreground">You can ask again if you still need help.</p>
                  </div>
                ) : myPasswordRequest ? (
                  <p className="mt-2 text-sm font-medium text-primary">
                    {passwordPending
                      ? `Request sent ${format(new Date(myPasswordRequest.requested_at), 'MMM d, yyyy h:mm a')}. Waiting for the admin.`
                      : myPasswordRequest.resolved_at
                        ? `The admin set a new password on ${format(new Date(myPasswordRequest.resolved_at), 'MMM d, yyyy')}. Check your email.`
                        : null}
                  </p>
                ) : null}
                <Button
                  type="button"
                  variant="secondary"
                  className="action-btn mt-3 gap-2"
                  disabled={passwordPending || requestPasswordChange.isPending}
                  onClick={() => setAskAdminOpen(true)}
                >
                  <Send className="h-4 w-4" />
                  {passwordPending
                    ? 'Request sent'
                    : myPasswordRequest?.status === 'rejected'
                      ? 'Ask the admin again'
                      : 'Ask the admin to change my password'}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>

      <ReqiConfirmDialog
        open={askAdminOpen}
        onOpenChange={(open) => {
          if (!open && !requestPasswordChange.isPending) setAskAdminOpen(false);
        }}
        pending={requestPasswordChange.isPending}
        bubble="Want me to ask the admin to reset your password?"
        title="Notify the admin?"
        description={`Reqi will let the admin know right away. They'll set a temporary password and email it to ${email}. Sign in with it, then change it here.`}
        cancelLabel="Not now"
        confirmLabel="Yes, notify the admin"
        pendingLabel="Notifying..."
        onConfirm={() => void handleAskAdmin()}
      />
    </div>
  );
};

export default ProfilePage;
