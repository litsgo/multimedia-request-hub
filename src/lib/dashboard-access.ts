export const ADMIN_EMAIL = import.meta.env.VITE_ADMIN_EMAIL ?? 'multimediabugemco@gmail.com';
export const REQUESTS_VIEWER_EMAIL = 'l.c.manaran@bugemco.coop';
// A requester who can also open the read-only dashboard of all requests.
export const REQUESTS_VIEWER_REQUESTER_EMAIL = 'msmanaran.bugemco@gmail.com';

export type DashboardRole = 'admin' | 'viewer' | 'viewer-requester' | 'requester';

export function getDashboardRole(email: string | null | undefined, metadataRole?: unknown): DashboardRole {
  const normalizedEmail = email?.trim().toLowerCase();

  if (normalizedEmail === REQUESTS_VIEWER_EMAIL) return 'viewer';
  if (normalizedEmail === REQUESTS_VIEWER_REQUESTER_EMAIL) return 'viewer-requester';
  if (normalizedEmail === ADMIN_EMAIL.toLowerCase() || metadataRole === 'admin') return 'admin';
  return 'requester';
}

// Roles that use the requester area (own requests, profile, request form).
export function isRequesterRole(role: DashboardRole): boolean {
  return role === 'requester' || role === 'viewer-requester';
}
