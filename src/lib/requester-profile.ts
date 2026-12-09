import type { User } from '@supabase/supabase-js';

export const EMPLOYEE_ID_PATTERN = /^\d{4}-\d{3}$/;

export function isValidEmployeeId(employeeId: string): boolean {
  return EMPLOYEE_ID_PATTERN.test(employeeId.trim());
}

export function isGoogleUser(
  user: Pick<User, 'app_metadata' | 'user_metadata' | 'identities'>,
): boolean {
  return (
    user.app_metadata?.provider === 'google' ||
    (Array.isArray(user.app_metadata?.providers) && user.app_metadata.providers.includes('google')) ||
    user.identities?.some((identity) => identity.provider === 'google') === true
  );
}

export function requiresGoogleRequesterProfile(
  user: Pick<User, 'app_metadata' | 'user_metadata' | 'identities'>,
): boolean {
  if (!isGoogleUser(user)) return false;

  return ['employee_id', 'full_name', 'branch', 'position'].some((field) => {
    const value = user.user_metadata?.[field];
    return typeof value !== 'string' || value.trim().length === 0;
  });
}
