import { describe, expect, it } from 'vitest';
import { classifyLoginError, describeAuthLinkError, diagnoseLoginError, reqiLoginReaction } from '@/lib/login-errors';

describe('diagnoseLoginError', () => {
  it('points at the email field when the email is not a valid address', async () => {
    await expect(diagnoseLoginError({ message: 'Invalid login credentials' }, 'not-an-email')).resolves.toEqual({
      message: 'Enter a valid email address.',
      field: 'email',
    });
  });

  it('points at the email field for an unconfirmed email', async () => {
    const diagnosis = await diagnoseLoginError({ message: 'Email not confirmed' }, 'a@b.co');
    expect(diagnosis.field).toBe('email');
  });

  it('does not blame a field for rate limits or unknown errors', async () => {
    expect((await diagnoseLoginError({ message: 'Too many requests' }, 'a@b.co')).field).toBeNull();
    expect((await diagnoseLoginError({ message: 'Failed to fetch' }, 'a@b.co')).field).toBeNull();
  });
});

describe('reqiLoginReaction', () => {
  it('names the field Reqi is pointing at', () => {
    expect(reqiLoginReaction({ message: 'Password is incorrect.', field: 'password' })).toMatch(/password/i);
    expect(reqiLoginReaction({ message: 'No account found.', field: 'email' })).toMatch(/email/i);
    expect(reqiLoginReaction({ message: 'Email or password is incorrect.', field: 'both' })).toMatch(/email or password/i);
  });

  it('sends requester accounts to the main sign-in page', () => {
    expect(
      reqiLoginReaction({ message: 'This account does not have dashboard access.', field: 'email' }),
    ).toMatch(/main sign-in page/);
  });
});

describe('describeAuthLinkError', () => {
  it('explains an expired or already used confirmation link', () => {
    expect(
      describeAuthLinkError({
        hash: '#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired',
        search: '',
      }),
    ).toMatch(/expired or was already used/);
  });

  it('falls back to the description for other link errors, including query-string errors', () => {
    expect(
      describeAuthLinkError({ hash: '', search: '?error=server_error&error_description=Something+broke' }),
    ).toBe('Something broke');
  });

  it('ignores normal page loads and successful sign-in links', () => {
    expect(describeAuthLinkError({ hash: '', search: '' })).toBeNull();
    expect(describeAuthLinkError({ hash: '#access_token=abc&type=signup', search: '' })).toBeNull();
  });
});

describe('classifyLoginError', () => {
  it('recognizes wrong email or password', () => {
    expect(classifyLoginError({ message: 'Invalid login credentials' })).toBe('invalid_credentials');
    expect(classifyLoginError({ message: 'anything', code: 'invalid_credentials' })).toBe('invalid_credentials');
  });

  it('recognizes an unconfirmed email', () => {
    expect(classifyLoginError({ message: 'Email not confirmed' })).toBe('email_not_confirmed');
  });

  it('recognizes rate limiting', () => {
    expect(classifyLoginError({ message: 'Request rate limit reached', code: 'over_request_rate_limit' })).toBe('rate_limited');
  });

  it('leaves other errors as they are', () => {
    expect(classifyLoginError({ message: 'Failed to fetch' })).toBe('other');
  });
});
