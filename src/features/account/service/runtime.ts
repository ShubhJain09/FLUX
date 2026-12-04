import type { Session } from '../types';
import { completeRedirectSignIn, toSessionUser, watchUser } from './auth';
import { ensureProfile, isAdministrator } from './data';

/**
 * Connects Firebase Auth to the session store. The admin flag comes from the protected
 * roles collection (readable, never writable, by its owner); suspension from the profile.
 */
export function attachSession(update: (next: Partial<Session>) => void) {
  // Finish a Google redirect sign-in if the page is returning from one.
  void completeRedirectSignIn().catch(() => undefined);
  watchUser(async user => {
    if (!user) {
      update({ status: 'signed-out', user: null, isAdmin: false, suspended: false });
      return;
    }
    const sessionUser = toSessionUser(user);
    // Report signed-in only once the profile exists and role/suspension are known, so pages never
    // act on a half-initialised session (e.g. a first profile read or an admin briefly denied).
    const [profile, admin] = await Promise.all([
      ensureProfile(sessionUser).catch(() => null),
      isAdministrator(user.uid),
    ]);
    update({ status: 'signed-in', user: sessionUser, isAdmin: admin, suspended: profile?.status === 'suspended' });
  });
}
