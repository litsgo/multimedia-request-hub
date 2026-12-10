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

export type LoginErrorField = 'email' | 'password' | 'both' | null;

export interface LoginErrorDiagnosis {
  message: string;
  /** Which login field is wrong, so the form (and Reqi) can point at it. */
  field: LoginErrorField;
}

export async function diagnoseLoginError(
  error: { message: string; code?: string },
  email: string,
): Promise<LoginErrorDiagnosis> {
  switch (classifyLoginError(error)) {
    case 'invalid_credentials': {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return { message: 'Enter a valid email address.', field: 'email' };
      const registered = await isRegisteredEmail(email);
      if (registered === true) return { message: 'Password is incorrect.', field: 'password' };
      if (registered === false) {
        return { message: 'No account found with this email address. Check the email or sign up.', field: 'email' };
      }
      return { message: 'Email or password is incorrect.', field: 'both' };
    }
    case 'email_not_confirmed':
      return {
        message: 'Your email is not confirmed yet. Open the confirmation email we sent you, then sign in.',
        field: 'email',
      };
    case 'rate_limited':
      return { message: 'Too many sign-in attempts. Please wait a few minutes and try again.', field: null };
    default:
      return { message: error.message, field: null };
  }
}

export async function describeLoginError(error: { message: string; code?: string }, email: string): Promise<string> {
  return (await diagnoseLoginError(error, email)).message;
}

// What Reqi says when sign-in fails, pointing at the field that needs fixing.
export function reqiLoginReaction(diagnosis: LoginErrorDiagnosis): string {
  switch (diagnosis.field) {
    case 'password':
      return "Oops! That password isn't right. Try again?";
    case 'email':
      if (diagnosis.message.startsWith('Your email is not confirmed')) {
        return 'Almost there! Confirm your email first, then sign in.';
      }
      if (diagnosis.message.includes('dashboard access')) {
        return 'That account is for requesters. Please use the main sign-in page!';
      }
      return "Hmm, I can't find that email. Double-check it?";
    case 'both':
      return "Something's off with the email or password. Check both?";
    default:
      return "Uh oh! I couldn't sign you in. Let's try again in a moment.";
  }
}
