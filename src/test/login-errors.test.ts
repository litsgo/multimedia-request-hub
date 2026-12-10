import { describe, expect, it } from 'vitest';
import { classifyLoginError, describeAuthLinkError } from '@/lib/login-errors';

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
