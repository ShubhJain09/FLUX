import { ContactPage } from './ContactPage';
import { HelpPage } from './help/HelpPage';
import { PrivacyPage } from './PrivacyPage';
import { TermsPage } from './TermsPage';

export const INFO_ROUTES = ['/privacy', '/terms', '/help', '/contact'] as const;
export type InfoRoute = typeof INFO_ROUTES[number];

/** Public, account-free pages. Lazily loaded; they never load the Firebase SDK themselves. */
export function InfoApp({ route }: { route: InfoRoute }) {
  switch (route) {
    case '/privacy': return <PrivacyPage />;
    case '/terms': return <TermsPage />;
    case '/help': return <HelpPage />;
    case '/contact': return <ContactPage />;
  }
}
