import { useEffect } from 'react';
import { useSession } from '../session';
import { requestedDestination } from './validation';

/**
 * Already signed in and sent here with a safe `next` (e.g. from the Studio gate): continue straight there
 * instead of showing the form again. Returns true while that navigation is under way.
 */
export function useContinueWhenSignedIn(enabled: boolean) {
  const session = useSession();
  const next = requestedDestination();
  const continuing = enabled && session.status === 'signed-in' && next !== null;
  useEffect(() => { if (continuing && next) window.location.replace(next); }, [continuing, next]);
  return continuing;
}
