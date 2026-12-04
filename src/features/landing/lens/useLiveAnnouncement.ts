import { useEffect, useState } from 'react';

/**
 * Trailing-debounced text for a polite live region: a message is announced only after it has stayed
 * unchanged for `delayMs`, so sweeping the lens across several roads produces one announcement.
 * `null` keeps the last announcement and schedules nothing.
 */
export function useLiveAnnouncement(message: string | null, delayMs: number): string {
  const [announced, setAnnounced] = useState('');
  useEffect(() => {
    if (message === null) return;
    const timer = setTimeout(() => setAnnounced(message), delayMs);
    return () => clearTimeout(timer);
  }, [message, delayMs]);
  return announced;
}
