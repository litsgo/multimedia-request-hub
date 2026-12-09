export const ADMIN_EMAIL = import.meta.env.VITE_ADMIN_EMAIL ?? 'multimediabugemco@gmail.com';
export const REQUESTS_VIEWER_EMAIL = 'l.c.manaran@bugemco.coop';

export type DashboardRole = 'admin' | 'viewer' | 'requester';

export function getDashboardRole(email: string | null | undefined, metadataRole?: unknown): DashboardRole {
  const normalizedEmail = email?.trim().toLowerCase();

  if (normalizedEmail === REQUESTS_VIEWER_EMAIL) return 'viewer';
  if (normalizedEmail === ADMIN_EMAIL.toLowerCase() || metadataRole === 'admin') return 'admin';
  return 'requester';
}
