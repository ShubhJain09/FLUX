import type { CSSProperties } from 'react';

/** Sets the `--tone` custom property the panel styles use for status colour. */
export function tone(color: string): CSSProperties {
  return { '--tone': color } as CSSProperties;
}
