import { describe, expect, it } from 'vitest';
import { classifyLoginError } from '@/lib/login-errors';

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
