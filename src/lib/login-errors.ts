import { supabase } from '@/integrations/supabase/client';
import { ADMIN_EMAIL, REQUESTS_VIEWER_EMAIL, REQUESTS_VIEWER_REQUESTER_EMAIL } from '@/lib/dashboard-access';

export type LoginErrorKind = 'invalid_credentials' | 'email_not_confirmed' | 'rate_limited' | 'other';

export function classifyLoginError(error: { message: string; code?: string }): LoginErrorKind {
  const message = error.message.toLowerCase();
  if (error.code === 'invalid_credentials' || message.includes('invalid login credentials')) return 'invalid_credentials';
  if (error.code === 'email_not_confirmed' || message.includes('email not confirmed')) return 'email_not_confirmed';
  if (error.code?.includes('rate_limit') || message.includes('rate limit') || message.includes('too many')) return 'rate_limited';
  return 'other';
}

const DASHBOARD_EMAILS = [ADMIN_EMAIL, REQUESTS_VIEWER_EMAIL, REQUESTS_VIEWER_REQUESTER_EMAIL].map((email) =>
  email.toLowerCase(),
);

// Supabase reports a wrong email and a wrong password the same way ("Invalid login
// credentials"). Requester accounts are publicly readable, so check whether the email
// is registered to tell the user which one is wrong.
async function isRegisteredEmail(email: string): Promise<boolean | null> {
  const normalizedEmail = email.trim().toLowerCase();
  if (DASHBOARD_EMAILS.includes(normalizedEmail)) return true;

  const { data, error } = await supabase
    .from('employees')
    .select('id')
    .ilike('email', normalizedEmail.replace(/[\\%_]/g, '\\$&'))
    .limit(1);
  if (error) return null;
  return data.length > 0;
}

// Supabase sends people back from a failed email link with the error in the URL,
// e.g. "#error=access_denied&error_code=otp_expired&error_description=...".
export function describeAuthLinkError(location: { hash: string; search: string }): string | null {
  const params = new URLSearchParams(location.hash.replace(/^#/, ''));
  new URLSearchParams(location.search).forEach((value, key) => {
    if (!params.has(key)) params.set(key, value);
  });

  const errorCode = params.get('error_code');
  if (!errorCode && !params.get('error')) return null;
  if (errorCode === 'otp_expired') {
    return 'This confirmation link has expired or was already used. Sign in below to get a new confirmation email.';
  }
  return params.get('error_description') ?? 'This email link could not be used. Please try again.';
}

export async function describeLoginError(error: { message: string; code?: string }, email: string): Promise<string> {
  switch (classifyLoginError(error)) {
    case 'invalid_credentials': {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return 'Enter a valid email address.';
      const registered = await isRegisteredEmail(email);
      if (registered === true) return 'Password is incorrect.';
      if (registered === false) return 'No account found with this email address. Check the email or sign up.';
      return 'Email or password is incorrect.';
    }
    case 'email_not_confirmed':
      return 'Your email is not confirmed yet. Open the confirmation email we sent you, then sign in.';
    case 'rate_limited':
      return 'Too many sign-in attempts. Please wait a few minutes and try again.';
    default:
      return error.message;
  }
}
