import { useEffect, useState, useSyncExternalStore } from 'react';
import { useReducedMotion } from 'motion/react';

interface NetworkInformationLike { saveData?: boolean; addEventListener?: (type: 'change', listener: () => void) => void; removeEventListener?: (type: 'change', listener: () => void) => void }

function connection(): NetworkInformationLike | undefined {
  return (navigator as Navigator & { connection?: NetworkInformationLike }).connection;
}

const subscribeVisibility = (onChange: () => void) => {
  document.addEventListener('visibilitychange', onChange);
  return () => document.removeEventListener('visibilitychange', onChange);
};

/** True while the tab is visible. Playback and render loops pause when it is hidden. */
export function useDocumentVisible(): boolean {
  return useSyncExternalStore(subscribeVisibility, () => document.visibilityState === 'visible', () => true);
}

/** Data Saver preference (Network Information API; absent in some browsers, treated as off). */
export function useSaveData(): boolean {
  const [saveData, setSaveData] = useState(() => connection()?.saveData === true);
  useEffect(() => {
    const info = connection();
    if (!info?.addEventListener) return;
    const update = () => setSaveData(info.saveData === true);
    info.addEventListener('change', update);
    return () => info.removeEventListener?.('change', update);
  }, []);
  return saveData;
}

/** Single source for motion preferences: the OS setting, read through Motion so JS and CSS agree. */
export function usePrefersReducedMotion(): boolean {
  return useReducedMotion() === true;
}

/** Matches a width media query and updates on resize (used for the < 700 px mascot rule). */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    onChange => { const list = matchMedia(query); list.addEventListener('change', onChange); return () => list.removeEventListener('change', onChange); },
    () => matchMedia(query).matches,
    () => false,
  );
}
