import { Component, lazy, Suspense, useState, type ReactNode } from 'react';
import { FluxSymbol } from '../../components/brand/Brand';
import { hasGeography } from './model/document';
import { mapCapability } from './renderCapability';
import { ContextPanel } from './panel/ContextPanel';
import { SchematicCanvas } from './schematic/SchematicCanvas';
import { ObservabilityLedger } from './shell/ObservabilityLedger';
import { PlaceTitle } from './shell/PlaceTitle';
import { StudioBar } from './shell/StudioBar';
import { StudioProvider, useStudio } from './state/StudioStore';
import { VerifyPanel } from './verify/VerifyPanel';
import styles from './StudioPage.module.css';

// MapLibre and deck.gl are large; they load only when the map view is shown.
const MapCanvas = lazy(() => import('./map/MapCanvas').then(module => ({ default: module.MapCanvas })));


/** A map chunk or WebGL crash must not take the Studio down: report it and fall back to the schematic. */
class MapBoundary extends Component<{ onFailure: (reason: string) => void; children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch(error: unknown) {
    this.props.onFailure(error instanceof Error ? error.message : 'the map failed to start');
  }
  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

function MapLoading() {
  return (
    <div className={styles.loading} role="status">
      <FluxSymbol size={40} />
      <span>Loading map</span>
    </div>
  );
}

function StudioWorkspace() {
  const { state } = useStudio();
  const [mapFailure, setMapFailure] = useState<string | null>(() => {
    const capability = mapCapability();
    return capability.ok ? null : capability.reason;
  });
  const geographic = hasGeography(state.document);
  const mapAvailable = geographic && !mapFailure;
  const showMap = state.viewMode === 'map' && mapAvailable;
  const unavailableReason = !geographic
    ? 'This network is fictional and has no real geography; it is shown as a schematic.'
    : `Map unavailable (${mapFailure ?? ''}); the schematic is shown instead.`;
  // The hint describes map gestures; the schematic carries its own footnote.
  const hint = !showMap ? null : state.mode === 'blackout' ? 'Click a sensor to switch it off · Right-drag to orbit'
      : 'Drag to pan · Right-drag to orbit · Scroll to zoom · Click a road';

  return (
    <div className={styles.studio} data-component="Studio">
      <main className={styles.canvas} aria-label={showMap ? 'Map view' : 'Schematic network view'}>
        {showMap ? (
          <MapBoundary onFailure={setMapFailure}>
            <Suspense fallback={<MapLoading />}>
              <MapCanvas onUnavailable={setMapFailure} />
            </Suspense>
          </MapBoundary>
        ) : <SchematicCanvas />}
      </main>
      <div className={styles.scrim} aria-hidden="true" />

      <StudioBar mapAvailable={mapAvailable} mapUnavailableReason={unavailableReason} />
      <PlaceTitle />
      {state.viewMode === 'map' && mapFailure && geographic && (
        <p className={styles.fallbackNote} role="status">
          Map unavailable ({mapFailure}). Showing the schematic view; every calculation is unaffected.
        </p>
      )}
      <aside className={styles.panel} aria-label="Inspector" data-context-panel data-label-reserve>
        <ContextPanel />
      </aside>
      <ObservabilityLedger />
      {hint && <p className={styles.hint}>{hint}</p>}
      {state.verifyOpen && <div className={styles.drawerLayer}><VerifyPanel /></div>}
    </div>
  );
}

export function StudioPage() {
  return (
    <StudioProvider>
      <StudioWorkspace />
    </StudioProvider>
  );
}
