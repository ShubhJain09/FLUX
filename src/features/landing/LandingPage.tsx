import { BlindSpots } from './blind-spots/BlindSpots';
import { CompanionDock } from './companion/CompanionDock';
import { BlindCityExperiment } from './experiment/BlindCityExperiment';
import { Foundations } from './foundations/Foundations';
import { Hero } from './hero/Hero';
import { SiteFooter } from './layout/SiteFooter';
import { SiteNav } from './layout/SiteNav';
import { FluxLens } from './lens/FluxLens';
import { HowItWorks } from './movement/HowItWorks';
import { StudioCTA } from './studio-cta/StudioCTA';
import styles from './LandingPage.module.css';

/** The complete approved landing page, in the approved order (FLUX Landing.dc.html). */
export function LandingPage() {
  return (
    <>
      <a className={styles.skip} href="#blind-spots">Skip to content</a>
      <SiteNav inertTargetId="page-content" />
      <div id="page-content" className={styles.page}>
        <main>
          <Hero />
          <BlindSpots />
          <HowItWorks />
          <BlindCityExperiment />
          <FluxLens />
          <Foundations />
          <StudioCTA />
        </main>
        <SiteFooter />
      </div>
      <CompanionDock />
    </>
  );
}
