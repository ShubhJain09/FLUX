import { useId } from 'react';
import { FLUX_SYMBOL, FLUX_WORDMARK } from './geometry';
import styles from './Brand.module.css';

export function FluxSymbol({ size, label }: { size: number; label?: string }) {
  return (
    <svg viewBox={FLUX_SYMBOL.viewBox} width={size} height={size}
      role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <path d={FLUX_SYMBOL.head} fill="currentColor" fillRule="evenodd" />
      <rect className={styles.horizon} {...FLUX_SYMBOL.surface} />
    </svg>
  );
}

export function FluxWordmark({ height, label }: { height: number; label?: string }) {
  const clipId = useId();
  return (
    <svg viewBox={FLUX_WORDMARK.viewBox} width={height * FLUX_WORDMARK.width / FLUX_WORDMARK.height} height={height}
      role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <defs>
        <clipPath id={clipId}><rect width={FLUX_WORDMARK.width} height={FLUX_WORDMARK.height} /></clipPath>
      </defs>
      <g fill="none" stroke="currentColor" strokeWidth={FLUX_WORDMARK.stroke} strokeLinecap="butt" strokeLinejoin="miter">
        {FLUX_WORDMARK.paths.map(path => <path key={path} d={path} />)}
        <g clipPath={`url(#${clipId})`}>
          {FLUX_WORDMARK.clippedPaths.map(path => <path key={path} d={path} />)}
        </g>
      </g>
    </svg>
  );
}

export function BrandLockup({ size }: { size: 'nav' | 'footer' }) {
  return (
    <span className={styles[size]} role="img" aria-label="FLUX">
      <FluxSymbol size={size === 'nav' ? 34 : 52} />
      <FluxWordmark height={size === 'nav' ? 18 : 28} />
    </span>
  );
}
