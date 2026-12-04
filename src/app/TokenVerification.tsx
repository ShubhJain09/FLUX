import { useState } from 'react';
import { BrandLockup } from '../components/brand/Brand';
import { JunctionNode, RoadPath, SensorGlyph } from '../components/network-svg/NetworkMarks';
import { type RoadStyle, type SensorStyle } from '../components/network-svg/statusStyles';
import styles from './TokenVerification.module.css';

const roadSamples: { label: string; state: RoadStyle }[] = [
  { label: 'Measured', state: 'measured' },
  { label: 'Inferred', state: 'inferred' },
  { label: 'Unresolved ?', state: 'unresolved' },
  { label: 'Conflicting', state: 'conflict' },
];

const sensorSamples: { label: string; state: SensorStyle }[] = [
  { label: 'Online', state: 'online' },
  { label: 'Offline', state: 'offline' },
  { label: 'Suggested', state: 'suggested' },
  { label: 'Waiting', state: 'waiting' },
  { label: 'Synthetic', state: 'synthetic' },
];

const palettes = [
  { name: 'Surfaces', tokens: ['bg-0', 'bg-1', 'bg-2', 'surface'] },
  { name: 'Text', tokens: ['ink-1', 'ink-2', 'ink-3', 'ink-lede'] },
  { name: 'Analytical', tokens: ['green', 'amber', 'coral'] },
];

export function TokenVerification() {
  const [showTokens, setShowTokens] = useState(false);
  return (
    <>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <BrandLockup size="nav" />
          <span className={styles.rail}>Internal verification</span>
        </div>
      </header>
      <main className={styles.container}>
        <div className={styles.intro}>
          <h1>Design tokens</h1>
          <button className={styles.button} type="button" aria-controls="token-details"
            aria-expanded={showTokens} onClick={() => setShowTokens(value => !value)}>
            {showTokens ? 'Hide token details' : 'Show token details'}
            <span aria-hidden="true">{showTokens ? '−' : '+'}</span>
          </button>
        </div>

        <div className={styles.specimens}>
          <section className={styles.panel} aria-labelledby="type-heading">
            <h2 className={styles.panelHeading} id="type-heading">Typography</h2>
            <div className={styles.fontRow}>
              <div className={styles.typeLabel}><span>Funnel Display</span><span>600</span></div>
              <p className={styles.display}>Junction</p>
            </div>
            <div className={styles.fontRow}>
              <div className={styles.typeLabel}><span>Funnel Sans</span><span>400 / 500 / 600</span></div>
              <p className={styles.sansSpecimen}><span>Regular</span><span>Medium</span><span>Semibold</span></p>
            </div>
            <div className={styles.fontRow}>
              <div className={styles.typeLabel}><span>IBM Plex Mono</span><span>400 / 500</span></div>
              <p className={styles.monoSpecimen}><span>Inflow</span><span>Outflow</span></p>
            </div>
          </section>

          <section className={styles.panel} aria-labelledby="state-heading">
            <h2 className={styles.panelHeading} id="state-heading">Analytical states</h2>
            <div className={styles.statusGroup}>
              <h3 className={styles.rail}>Roads</h3>
              <ul className={styles.roads}>
                {roadSamples.map(({ label, state }) => (
                  <li key={state}>
                    <svg width="112" height="16" viewBox="0 0 112 16" aria-hidden="true">
                      <RoadPath path="M5 8H107" status={state} />
                      <JunctionNode x={5} y={8} />
                      <JunctionNode x={107} y={8} />
                    </svg>
                    <span>{label}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className={styles.statusGroup}>
              <h3 className={styles.rail}>Sensors</h3>
              <ul className={styles.sensors}>
                {sensorSamples.map(({ label, state }) => (
                  <li key={state}>
                    <svg width="22" height="22" aria-hidden="true">
                      <SensorGlyph x={11} y={11} status={state} />
                    </svg>
                    <span>{label}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </div>

        <section className={styles.palette} aria-labelledby="color-heading">
          <h2 className={styles.panelHeading} id="color-heading">Colour</h2>
          <div className={styles.colors}>
            {palettes.map(({ name, tokens }) => (
              <div key={name}>
                <h3 className={styles.rail}>{name}</h3>
                <ul>
                  {tokens.map(token => (
                    <li key={token}>
                      <span aria-hidden="true" className={styles.swatch} style={{ backgroundColor: `var(--${token})` }} />
                      <code>{token}</code>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <section className={styles.details} id="token-details" hidden={!showTokens} aria-labelledby="detail-heading">
          <h2 className={styles.panelHeading} id="detail-heading">Token details</h2>
          <dl>
            <dt>Lockup</dt><dd><BrandLockup size="footer" /></dd>
            <dt>Spacing</dt><dd>4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96, 128, 168 px</dd>
            <dt>Breakpoints</dt><dd>600, 700, 760, 900 px</dd>
            <dt>Radius</dt><dd>3 px controls · 0 px frames</dd>
            <dt>Motion</dt><dd>200 ms hover · 500 ms status</dd>
          </dl>
        </section>
      </main>
    </>
  );
}
