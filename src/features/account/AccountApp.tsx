import { useEffect } from 'react';
import type { AccountRoute } from './config';
import { ForgotPasswordPage } from './auth/ForgotPasswordPage';
import { SignInPage } from './auth/SignInPage';
import { SignUpPage } from './auth/SignUpPage';
import { AdminPage } from './pages/AdminPage';
import { ProfilePage } from './pages/ProfilePage';
import { WorkspacePage } from './pages/WorkspacePage';

const TITLES: Record<AccountRoute, string> = {
  '/signin': 'Sign in', '/signup': 'Create account', '/forgot-password': 'Reset password',
  '/profile': 'Profile', '/workspace': 'My workspace', '/admin': 'FLUX Control',
};

/** Lazily loaded account area: the only bundle that pulls in the Firebase SDK. */
export function AccountApp({ route }: { route: AccountRoute }) {
  useEffect(() => { document.title = `FLUX · ${TITLES[route]}`; }, [route]);
  switch (route) {
    case '/signin': return <SignInPage />;
    case '/signup': return <SignUpPage />;
    case '/forgot-password': return <ForgotPasswordPage />;
    case '/profile': return <ProfilePage />;
    case '/workspace': return <WorkspacePage />;
    case '/admin': return <AdminPage />;
  }
}
