import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { LandingPage } from '../features/landing/LandingPage';
import { ACCOUNT_ROUTES, type AccountRoute } from '../features/account/config';
import { StudioGate } from '../features/account/StudioGate';
import { TokenVerification } from './TokenVerification';
import '../styles/fonts.css';
import '../styles/tokens.css';
import '../styles/global.css';

const root = document.getElementById('root');
if (!root) throw new Error('FLUX root element is missing.');

// Studio is code-split so the landing page never downloads the map and solver workspace.
const StudioPage = lazy(() => import('../features/studio/StudioPage').then(module => ({ default: module.StudioPage })));

// Account pages (and the Firebase SDK) load only on their own routes.
const AccountApp = lazy(() => import('../features/account/AccountApp').then(module => ({ default: module.AccountApp })));

// Public Help, Contact, Privacy and Terms pages (no account, no Firebase).
const InfoApp = lazy(() => import('../features/info/InfoApp').then(module => ({ default: module.InfoApp })));
const INFO_ROUTES = ['/privacy', '/terms', '/help', '/contact'];

// A handful of fixed routes, so a router dependency is not warranted.
const path = window.location.pathname.replace(/\/$/, '');
const accountRoute = (ACCOUNT_ROUTES as readonly string[]).includes(path) ? path as AccountRoute : null;
const infoRoute = INFO_ROUTES.includes(path) ? path as '/privacy' | '/terms' | '/help' | '/contact' : null;
const isTokenPage = path === '/design-tokens';
const isStudio = path === '/studio';
if (isTokenPage) document.title = 'FLUX · Design tokens';
if (isStudio) document.title = 'FLUX Studio · Traffic flow solver';

createRoot(root).render(
  <StrictMode>
    {isTokenPage ? <TokenVerification /> : isStudio ? (
      <StudioGate><Suspense fallback={null}><StudioPage /></Suspense></StudioGate>
    ) : infoRoute ? (
      <Suspense fallback={null}><InfoApp route={infoRoute} /></Suspense>
    ) : accountRoute ? (
      <Suspense fallback={null}><AccountApp route={accountRoute} /></Suspense>
    ) : <LandingPage />}
  </StrictMode>,
);
