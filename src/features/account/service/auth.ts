import {
  createUserWithEmailAndPassword, getRedirectResult, GoogleAuthProvider, onIdTokenChanged, reload,
  sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup, signInWithRedirect,
  signOut, updateProfile, type User,
} from 'firebase/auth';
import { AccountError, type SessionUser } from '../types';
import { ensureProfile, recordActivity, updateOwnProfile } from './data';
import { firebase } from './firebase';

export function toSessionUser(user: User): SessionUser {
  return {
    uid: user.uid, email: user.email, displayName: user.displayName, photoURL: user.photoURL,
    emailVerified: user.emailVerified,
    providers: user.providerData.map(provider => provider.providerId),
    createdAt: user.metadata.creationTime ? new Date(user.metadata.creationTime).toISOString() : null,
    lastSignInAt: user.metadata.lastSignInTime ? new Date(user.metadata.lastSignInTime).toISOString() : null,
  };
}

/** Plain-language messages. Sign-in failures never reveal whether an address is registered. */
const MESSAGES: Record<string, string> = {
  'auth/invalid-credential': 'That email and password do not match an account.',
  'auth/wrong-password': 'That email and password do not match an account.',
  'auth/user-not-found': 'That email and password do not match an account.',
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/email-already-in-use': 'An account already uses this email. Sign in instead, or reset the password.',
  'auth/weak-password': 'Use at least 8 characters for the password.',
  'auth/missing-password': 'Enter a password.',
  'auth/too-many-requests': 'Too many attempts. Wait a few minutes and try again.',
  'auth/network-request-failed': 'Network problem. Check the connection and try again.',
  'auth/popup-closed-by-user': 'The Google window was closed before signing in.',
  'auth/cancelled-popup-request': 'The Google window was closed before signing in.',
  'auth/account-exists-with-different-credential':
    'This email is already registered with another sign-in method. Sign in with email and password first.',
  'auth/user-disabled': 'This account has been disabled. Contact the FLUX team.',
  'auth/operation-not-allowed': 'This sign-in method is not enabled for this FLUX deployment.',
  'auth/unauthorized-domain': 'This site is not an authorised domain for sign-in yet.',
  'auth/requires-recent-login': 'For security, sign in again before doing this.',
};

export function accountError(error: unknown): AccountError {
  const code = typeof error === 'object' && error && 'code' in error ? String((error as { code: unknown }).code) : 'unknown';
  return new AccountError(MESSAGES[code] ?? 'Something went wrong. Try again.', code);
}

async function guarded<T>(task: () => Promise<T>): Promise<T> {
  try {
    return await task();
  } catch (error) {
    throw accountError(error);
  }
}

export function watchUser(listener: (user: User | null) => void) {
  // Token changes also fire after reload(), so emailVerified updates propagate.
  return onIdTokenChanged(firebase().auth, listener);
}

export function signUpWithEmail(name: string, email: string, password: string, continuePath = '/profile') {
  return guarded(async () => {
    const { user } = await createUserWithEmailAndPassword(firebase().auth, email.trim(), password);
    if (name.trim()) {
      await updateProfile(user, { displayName: name.trim() });
      // The session watcher may have created the profile before the name was set; record it there too.
      await ensureProfile(toSessionUser(user)).catch(() => null);
      await updateOwnProfile(user.uid, { displayName: name.trim() }).catch(() => undefined);
    }
    await sendEmailVerification(user, { url: `${window.location.origin}${continuePath}` });
    void recordActivity(user.uid, 'sign-up');
    return user;
  });
}

export function signInWithEmail(email: string, password: string) {
  return guarded(async () => {
    const { user } = await signInWithEmailAndPassword(firebase().auth, email.trim(), password);
    void recordActivity(user.uid, 'sign-in');
    return user;
  });
}

function googleProvider() {
  const provider = new GoogleAuthProvider();
  // Basic profile and email only (Firebase defaults). No Gmail or other Google API scopes.
  provider.setCustomParameters({ prompt: 'select_account' });
  return provider;
}

/** Popup first; browsers that block popups fall back to a full-page redirect. */
export function continueWithGoogle() {
  return guarded(async () => {
    try {
      const { user } = await signInWithPopup(firebase().auth, googleProvider());
      void recordActivity(user.uid, 'sign-in');
      return user;
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
        await signInWithRedirect(firebase().auth, googleProvider());
        return null;
      }
      throw error;
    }
  });
}

/** Completes a Google redirect sign-in after the page returns. */
export function completeRedirectSignIn() {
  return guarded(async () => {
    const result = await getRedirectResult(firebase().auth);
    if (result) void recordActivity(result.user.uid, 'sign-in');
    return result?.user ?? null;
  });
}

export function requestPasswordReset(email: string) {
  return guarded(() => sendPasswordResetEmail(firebase().auth, email.trim(), { url: `${window.location.origin}/signin` }));
}

export function resendVerification() {
  return guarded(async () => {
    const user = firebase().auth.currentUser;
    if (!user) throw Object.assign(new Error('signed out'), { code: 'auth/requires-recent-login' });
    await sendEmailVerification(user, { url: `${window.location.origin}/profile` });
  });
}

export function refreshUser() {
  return guarded(async () => {
    const user = firebase().auth.currentUser;
    if (user) {
      await reload(user);
      await user.getIdToken(true);
    }
    return user;
  });
}

export function updateDisplayName(name: string) {
  return guarded(async () => {
    const user = firebase().auth.currentUser;
    if (user) await updateProfile(user, { displayName: name.trim() });
  });
}

export function signOutUser() {
  return guarded(() => signOut(firebase().auth));
}
