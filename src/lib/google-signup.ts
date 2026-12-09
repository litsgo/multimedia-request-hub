export const GOOGLE_SIGNUP_STARTED_AT_KEY = 'auth:google-signup-started-at';

const GOOGLE_AUTH_CLOCK_SKEW_MS = 5_000;

export function isExistingGoogleAccount(
  userCreatedAt: string,
  signupStartedAt: number,
): boolean {
  const createdAt = Date.parse(userCreatedAt);
  return Number.isFinite(createdAt) &&
    Number.isFinite(signupStartedAt) &&
    createdAt < signupStartedAt - GOOGLE_AUTH_CLOCK_SKEW_MS;
}
