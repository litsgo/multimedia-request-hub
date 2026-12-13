import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { IDLE_LOGOUT_MS, getIdleState, readLastActivity, writeLastActivity } from '@/lib/idle-logout';
import { ReqiConfirmDialog } from './ReqiConfirmDialog';

const ACTIVITY_EVENTS = ['pointerdown', 'pointermove', 'keydown', 'scroll', 'touchstart', 'wheel'] as const;
const CHECK_INTERVAL_MS = 30 * 1000;
// Mouse moves fire constantly; record activity at most this often.
const ACTIVITY_THROTTLE_MS = 15 * 1000;

// Signs out any account (admin or requester) after 5 hours without activity in any tab,
// with a Reqi warning in the last 5 minutes.
export function IdleLogout() {
  const navigate = useNavigate();
  const [signedIn, setSignedIn] = useState(false);
  const [warning, setWarning] = useState(false);
  const [minutesLeft, setMinutesLeft] = useState(5);
  // Start from the saved time, so reopening the site after the browser was closed (or
  // the computer slept) past the limit still signs out, even if the mouse moves first.
  const savedOnLoad = useRef(readLastActivity());
  const lastActivity = useRef(savedOnLoad.current ?? Date.now());
  const expiredOnLoad = useRef(
    savedOnLoad.current !== null && getIdleState(savedOnLoad.current, Date.now()) === 'expired',
  );
  const lastWrite = useRef(0);
  const warningOpen = useRef(false);
  const signingOut = useRef(false);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data: { session } }) => {
      // Signed out on load: the old time belongs to a past session, not the next sign-in.
      if (!session) expiredOnLoad.current = false;
      setSignedIn(Boolean(session));
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSignedIn(Boolean(session));
    });
    return () => subscription.unsubscribe();
  }, []);

  const recordActivity = useCallback((force = false) => {
    const now = Date.now();
    lastActivity.current = now;
    if (force || now - lastWrite.current >= ACTIVITY_THROTTLE_MS) {
      lastWrite.current = now;
      writeLastActivity(now);
    }
  }, []);

  const signOut = useCallback(async () => {
    if (signingOut.current) return;
    signingOut.current = true;
    warningOpen.current = false;
    setWarning(false);
    try {
      await supabase.auth.signOut();
    } finally {
      signingOut.current = false;
    }
    toast.info('You were logged out due to inactivity. Please sign in again.');
    navigate('/', { replace: true });
  }, [navigate]);

  const check = useCallback(() => {
    // Use whichever is newer: this tab's activity or another tab's.
    const latest = Math.max(lastActivity.current, readLastActivity() ?? 0);
    lastActivity.current = latest;
    const now = Date.now();
    const state = getIdleState(latest, now);
    if (state === 'expired') {
      void signOut();
    } else if (state === 'warning') {
      setMinutesLeft(Math.max(1, Math.ceil((latest + IDLE_LOGOUT_MS - now) / 60000)));
      warningOpen.current = true;
      setWarning(true);
    } else if (warningOpen.current) {
      // Activity in another tab while the warning was showing.
      warningOpen.current = false;
      setWarning(false);
    }
  }, [signOut]);

  // Activity is recorded on every page, signed in or not: typing a password on the login
  // page is what starts a fresh 5 hours, so an old timestamp can't sign out a new login.
  useEffect(() => {
    const onActivity = () => {
      // Once Reqi is asking, only "Stay signed in" counts, so a stray mouse move doesn't
      // dismiss the warning unseen.
      if (!warningOpen.current) recordActivity();
    };
    for (const event of ACTIVITY_EVENTS) window.addEventListener(event, onActivity, { passive: true });
    return () => {
      for (const event of ACTIVITY_EVENTS) window.removeEventListener(event, onActivity);
    };
  }, [recordActivity]);

  useEffect(() => {
    if (!signedIn) return;

    if (expiredOnLoad.current) {
      expiredOnLoad.current = false;
      void signOut();
      return;
    }
    if (!readLastActivity()) recordActivity(true);
    check();

    const onVisible = () => {
      if (document.visibilityState === 'visible') check();
    };
    document.addEventListener('visibilitychange', onVisible);
    const timer = window.setInterval(check, CHECK_INTERVAL_MS);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.clearInterval(timer);
    };
  }, [signedIn, check, recordActivity, signOut]);

  const staySignedIn = () => {
    warningOpen.current = false;
    setWarning(false);
    recordActivity(true);
  };

  if (!signedIn) return null;

  return (
    <ReqiConfirmDialog
      open={warning}
      onOpenChange={(open) => {
        // Closing with Escape counts as staying; "Log out now" signs out first.
        if (!open && !signingOut.current) staySignedIn();
      }}
      bubble="Still there? It's been quiet for a while!"
      title="Are you still working?"
      description={`You've been inactive for almost 5 hours. For your security, Reqi will log you out in about ${minutesLeft} minute${minutesLeft === 1 ? '' : 's'}.`}
      cancelLabel="Log out now"
      confirmLabel="Stay signed in"
      onConfirm={staySignedIn}
      onCancel={() => void signOut()}
    />
  );
}
