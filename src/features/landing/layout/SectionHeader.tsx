import type { CSSProperties, ReactNode } from 'react';
import styles from './SectionHeader.module.css';

/**
 * Approved section opening: numbered mono kicker, then the H2 beside an optional lede in a wrapping row.
 * Flex bases and max widths differ per section in the prototype, so they are passed in, not guessed.
 */
export function SectionHeader({ number, kicker, title, titleId, lede, titleBasis, titleMax, ledeBasis }: {
  number: string; kicker: string; title: ReactNode; titleId: string; lede?: ReactNode;
  titleBasis: string; titleMax?: string; ledeBasis?: string;
}) {
  return (
    <>
      <p className={styles.kicker}><span className={styles.number}>{number}</span><span className={styles.rule} aria-hidden="true" /><span>{kicker}</span></p>
      <div className={styles.row}>
        <h2 id={titleId} className={styles.title} style={{ flex: `1 1 ${titleBasis}`, maxWidth: titleMax } as CSSProperties}>{title}</h2>
        {lede && <p className={styles.lede} style={{ flex: `0 1 ${ledeBasis ?? '440px'}` }}>{lede}</p>}
      </div>
    </>
  );
}
