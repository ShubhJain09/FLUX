import { useState } from 'react';
import { continueWithGoogle } from '../service/auth';
import { messageOf } from './AuthForm';
import { nextDestination } from './validation';

/** Google popup sign-in. A null result means the browser fell back to a full-page redirect. */
export function useGoogleSignIn(onError: (message: string) => void) {
  const [busy, setBusy] = useState(false);
  async function start() {
    setBusy(true);
    try {
      const user = await continueWithGoogle();
      // Redirect fallback: the page is navigating away; keep the busy state until it does.
      if (user) window.location.assign(nextDestination());
    } catch (reason) {
      onError(messageOf(reason));
      setBusy(false);
    }
  }
  return { busy, start };
}
