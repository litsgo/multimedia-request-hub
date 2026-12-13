export const IDLE_LOGOUT_MS = 5 * 60 * 60 * 1000;
export const IDLE_WARNING_MS = 5 * 60 * 1000;
// Shared by every open tab, so activity in one keeps the others signed in.
export const LAST_ACTIVITY_KEY = 'multimedia-request-last-activity';

export type IdleState = 'active' | 'warning' | 'expired';

// Whether a signed-in account is still active, should be warned, or must be signed out.
export function getIdleState(lastActivity: number, now: number): IdleState {
  const idleFor = now - lastActivity;
  if (idleFor >= IDLE_LOGOUT_MS) return 'expired';
  if (idleFor >= IDLE_LOGOUT_MS - IDLE_WARNING_MS) return 'warning';
  return 'active';
}

export function readLastActivity(): number | null {
  try {
    const value = Number(window.localStorage.getItem(LAST_ACTIVITY_KEY));
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

export function writeLastActivity(time: number): void {
  try {
    window.localStorage.setItem(LAST_ACTIVITY_KEY, String(time));
  } catch {
    // Storage can be blocked (private mode); the in-memory timer still works.
  }
}
