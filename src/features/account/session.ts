import { useSyncExternalStore } from 'react';
import { isAuthConfigured, useEmulators } from './config';
import type { Session } from './types';

/**
 * App-wide session store. It holds no Firebase import itself: the SDK is loaded on demand
 * (`startSession`) so pages that never need an account do not pay for it until needed.
 */
let session: Session = {
  status: isAuthConfigured ? 'loading' : 'unconfigured', user: null, isAdmin: false, suspended: false, emulator: useEmulators,
};
const listeners = new Set<() => void>();
let started: Promise<void> | null = null;

export function setSession(next: Partial<Session>) {
  session = { ...session, ...next };
  listeners.forEach(listener => listener());
}

export function getSession() {
  return session;
}

/** If Firebase has not reported any auth state by then, protected pages show an error with a retry. */
const INITIALISATION_TIMEOUT_MS = 15_000;

/** Loads Firebase and starts watching the signed-in user. Safe to call repeatedly. */
export function startSession() {
  if (!isAuthConfigured) return Promise.resolve();
  if (!started) {
    const timer = setTimeout(() => { if (session.status === 'loading') setSession({ status: 'error' }); }, INITIALISATION_TIMEOUT_MS);
    started = import('./service/runtime')
      .then(runtime => runtime.attachSession(next => { clearTimeout(timer); setSession(next); }))
      .catch(() => { clearTimeout(timer); setSession({ status: 'error' }); });
  }
  return started;
}

/** Retry after an initialisation failure (e.g. the network was unavailable). */
export function retrySession() {
  started = null;
  setSession({ status: 'loading' });
  return startSession();
}

export function useSession(): Session {
  return useSyncExternalStore(
    listener => {
      listeners.add(listener);
      void startSession();
      return () => listeners.delete(listener);
    },
    getSession,
    getSession,
  );
}
