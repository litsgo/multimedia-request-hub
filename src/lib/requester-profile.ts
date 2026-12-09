import type { User } from '@supabase/supabase-js';

export function requiresGoogleRequesterProfile(
  user: Pick<User, 'app_metadata' | 'user_metadata' | 'identities'>,
): boolean {
  const isGoogleUser =
    user.app_metadata?.provider === 'google' ||
    (Array.isArray(user.app_metadata?.providers) && user.app_metadata.providers.includes('google')) ||
    user.identities?.some((identity) => identity.provider === 'google');

  if (!isGoogleUser) return false;

  return ['full_name', 'branch', 'position'].some((field) => {
    const value = user.user_metadata?.[field];
    return typeof value !== 'string' || value.trim().length === 0;
  });
}
