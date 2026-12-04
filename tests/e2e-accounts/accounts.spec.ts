import { execFileSync } from 'node:child_process';
import { expect, test, type Page } from '@playwright/test';

// Runs against the Firebase Auth + Firestore emulators (demo project). Real Google sign-in is not
// covered here; it needs a configured Firebase project.
const AUTH = 'http://127.0.0.1:9099';
const FIRESTORE = 'http://127.0.0.1:8080';
const PROJECT = 'demo-flux';
const PASSWORD = 'traffic-flow-2026';

test.beforeAll(async ({ request }) => {
  await request.delete(`${AUTH}/emulator/v1/projects/${PROJECT}/accounts`);
  await request.delete(`${FIRESTORE}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`);
});

function uniqueEmail(name: string) {
  return `${name}.${Date.now()}@gmail.com`;
}

async function signUp(page: Page, name: string, email: string) {
  await page.goto('/signup');
  await page.getByLabel('Name').fill(name);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'Check your inbox' })).toBeVisible();
}

async function signIn(page: Page, email: string, next = '/workspace') {
  await page.goto(`/signin?next=${encodeURIComponent(next)}`);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL(url => url.pathname === next.split('?')[0]);
}

test('sign-up sends verification, sign-out and sign-in round trip, wrong password is rejected', async ({ page, request }) => {
  const email = uniqueEmail('ada');
  await signUp(page, 'Ada Lovelace', email);
  // The Auth emulator records the verification email it would have sent.
  const codes = await (await request.get(`${AUTH}/emulator/v1/projects/${PROJECT}/oobCodes`)).json() as { oobCodes: { email: string; requestType: string }[] };
  expect(codes.oobCodes.some(code => code.email === email && code.requestType === 'VERIFY_EMAIL')).toBe(true);

  await page.goto('/studio');
  await page.getByRole('button', { name: /account|Ada/i }).first().click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  // Signing out from Studio returns to the sign-in page (Studio requires an account).
  await page.waitForURL(url => url.pathname === '/signin');

  await page.goto('/signin');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill('not-the-password');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('That email and password do not match an account.').first()).toBeVisible();

  await signIn(page, email, '/studio');
  await expect(page.getByTestId('solve-status')).toBeVisible();
});

test('password reset never reveals whether an account exists', async ({ page, request }) => {
  await page.goto('/forgot-password');
  await page.getByLabel('Email').fill('nobody@example.com');
  await page.getByRole('button', { name: 'Send reset link' }).click();
  await expect(page.getByText(/If an account exists for nobody@example.com/)).toBeVisible();

  const email = uniqueEmail('reset');
  await signUp(page, 'Reset User', email);
  await page.goto('/forgot-password');
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Send reset link' }).click();
  await expect(page.getByText(new RegExp(`If an account exists for ${email.replace('.', '\\.')}`))).toBeVisible();
  const codes = await (await request.get(`${AUTH}/emulator/v1/projects/${PROJECT}/oobCodes`)).json() as { oobCodes: { email: string; requestType: string }[] };
  expect(codes.oobCodes.some(code => code.email === email && code.requestType === 'PASSWORD_RESET')).toBe(true);
});

test('protected pages send signed-out visitors to sign in', async ({ page }) => {
  for (const path of ['/studio', '/workspace', '/profile', '/admin']) {
    await page.goto(path);
    await page.waitForURL(url => url.pathname === '/signin');
    expect(new URL(page.url()).searchParams.get('next')).toBe(path);
  }
});

test('a Studio network saves to the workspace, persists, and refuses a stale overwrite', async ({ page }) => {
  const email = uniqueEmail('grace');
  await signUp(page, 'Grace Hopper', email);
  await page.goto('/studio');
  await page.getByTestId('scenario-select').selectOption('infeasible');
  await page.getByRole('button', { name: 'Save to workspace' }).click();
  await page.getByLabel('Project name').fill('Infeasible demo');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  const sync = page.getByTestId('cloud-sync');
  await expect(sync).toHaveAttribute('data-status', 'saved');
  await expect(page).toHaveURL(/\?project=/);
  const projectUrl = page.url();

  // Edit → dirty → save.
  await page.getByRole('tab', { name: /Model/ }).click();
  const builder = page.getByRole('complementary', { name: 'Network builder' });
  await builder.getByRole('button', { name: 'Add junction' }).click();
  await expect(sync).toHaveAttribute('data-status', 'dirty');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(sync).toHaveAttribute('data-status', 'saved');

  // Reload: the cloud copy (6 junctions) opens, and the classification is still engine-derived.
  await page.goto(projectUrl);
  await expect(sync).toHaveAttribute('data-status', 'saved');
  await expect(page.getByTestId('solve-status').getByRole('heading')).toHaveText('Physically infeasible');

  // A second tab saves first; the first tab's save is refused instead of overwriting it.
  const other = await page.context().newPage();
  await other.goto(projectUrl);
  await expect(other.getByTestId('cloud-sync')).toHaveAttribute('data-status', 'saved');
  await other.getByRole('tab', { name: /Model/ }).click();
  await other.getByRole('complementary', { name: 'Network builder' }).getByRole('button', { name: 'Add junction' }).click();
  await other.getByRole('button', { name: 'Save changes' }).click();
  await expect(other.getByTestId('cloud-sync')).toHaveAttribute('data-status', 'saved');

  await page.getByRole('tab', { name: /Model/ }).click();
  await builder.getByRole('button', { name: 'Add junction' }).click();
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(sync).toHaveAttribute('data-status', 'conflict');
  await page.getByRole('button', { name: 'Save as copy' }).click();
  await expect(sync).toHaveAttribute('data-status', 'saved');
  await expect(sync).toContainText('(copy)');
});

test('administrator access comes only from the protected role', async ({ page }) => {
  const email = uniqueEmail('admin');
  await signUp(page, 'Control Admin', email);
  await page.goto('/admin');
  await expect(page.getByText(/Administrator access required/i)).toBeVisible();

  // Trusted bootstrap path (Admin SDK against the emulators), as documented in FIREBASE_SETUP.md.
  execFileSync('node', ['scripts/grant-admin.mjs', '--email', email], {
    env: { ...process.env, FIRESTORE_EMULATOR_HOST: '127.0.0.1:8080', FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099', GCLOUD_PROJECT: PROJECT },
  });
  await page.reload();
  await expect(page.getByText(/Registered profiles/i).first()).toBeVisible();
  await expect(page.getByText(email).first()).toBeVisible();
});
