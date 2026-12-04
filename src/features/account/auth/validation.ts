/** Client-side checks that mirror Firebase's own rules, so most mistakes never reach the network. */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MIN_PASSWORD_LENGTH = 8;

export function emailProblem(email: string): string | null {
  if (!email.trim()) return 'Enter your email address.';
  if (!EMAIL_PATTERN.test(email.trim())) return 'Enter a valid email address, like name@example.com.';
  return null;
}

export function passwordProblem(password: string): string | null {
  if (!password) return 'Enter a password.';
  if (password.length < MIN_PASSWORD_LENGTH) return `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
  return null;
}

/**
 * The `next` query parameter, accepted only as a same-site path. Absolute and protocol-relative
 * URLs (`//evil.example`) are rejected so sign-in cannot be used as an open redirect.
 */
const AUTH_PAGES = ['/signin', '/signup', '/forgot-password'];

/** A same-origin path to continue to, or null. Rejects other origins, other schemes and auth pages (loops). */
export function safeDestination(raw: string | null): string | null {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) return null;
  try {
    const url = new URL(raw, window.location.origin);
    if (url.origin !== window.location.origin || AUTH_PAGES.includes(url.pathname)) return null;
    return url.pathname + url.search + url.hash;
  } catch {
    return null;
  }
}

/** The requested `next` destination when it is safe; otherwise the fallback. */
export function requestedDestination(): string | null {
  return safeDestination(new URLSearchParams(window.location.search).get('next'));
}

export function nextDestination(fallback = '/workspace'): string {
  return requestedDestination() ?? fallback;
}
