import { expect, test, type Page } from '@playwright/test';

// Public Help, Contact, Privacy and Terms pages. They need no account; Studio stays protected.
const PAGES = [
  { path: '/privacy', title: 'Privacy Policy · FLUX', heading: 'Privacy Policy' },
  { path: '/terms', title: 'Terms & Conditions · FLUX', heading: 'Terms & Conditions' },
  { path: '/help', title: 'Help Center · FLUX', heading: 'How can we help?' },
  { path: '/contact', title: 'Contact & Support · FLUX', heading: 'Let’s get in touch.' },
] as const;

function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  return errors;
}

for (const { path, title, heading } of PAGES) {
  test(`${path} is public, titled and error-free`, async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
    await expect(page).toHaveTitle(title);
    expect(new URL(page.url()).pathname).toBe(path);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /.{40,}/);
    await expect(page.locator('[data-component="SiteFooter"]').getByRole('link', { name: 'Privacy Policy' })).toBeVisible();
    expect(errors).toEqual([]);
  });
}

test('homepage footer links to every support and legal page and GitHub', async ({ page }) => {
  await page.goto('/');
  const footer = page.locator('[data-component="SiteFooter"]');
  for (const [name, href] of [['Help Center', '/help'], ['Contact & Support', '/contact'], ['Privacy Policy', '/privacy'],
    ['Terms & Conditions', '/terms']] as const) {
    await expect(footer.getByRole('link', { name, exact: true })).toHaveAttribute('href', href);
  }
  await expect(footer.getByRole('link', { name: /GitHub/ })).toHaveAttribute('href', 'https://github.com/ShubhJain09/FLUX');
  await footer.getByRole('link', { name: 'Help Center', exact: true }).click();
  await expect(page).toHaveURL(/\/help$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
});

test('sign-in and sign-up pages link to Privacy, Terms and Help', async ({ page }) => {
  for (const path of ['/signin', '/signup']) {
    await page.goto(path);
    const legal = page.getByRole('navigation', { name: 'Legal and help' });
    await expect(legal.getByRole('link', { name: 'Privacy' })).toHaveAttribute('href', '/privacy');
    await expect(legal.getByRole('link', { name: 'Terms' })).toHaveAttribute('href', '/terms');
    await expect(legal.getByRole('link', { name: 'Help' })).toHaveAttribute('href', '/help');
  }
});

test('legal pages state the model and data limitations accurately', async ({ page }) => {
  await page.goto('/terms');
  await expect(page.getByText(/not a traffic-control, emergency-response or navigation system/)).toBeVisible();
  await expect(page.getByText(/sole basis for real-world safety-critical decisions/)).toBeVisible();
  await expect(page.getByText(/does not currently include an open-source licence/)).toBeVisible();
  await page.goto('/privacy');
  await expect(page.getByText('flux.studio.document.v1')).toBeVisible();
  await expect(page.getByText(/asia-south1/)).toBeVisible();
  await expect(page.getByText(/no self-service account deletion/i)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Privacy and Security in Firebase' })).toHaveAttribute('href', 'https://firebase.google.com/support/privacy');
});

const SUPPORT = 'workspaceshubhjain@gmail.com';

test('contact page offers real email channels to the approved address and never fakes a form', async ({ page }) => {
  await page.goto('/contact');
  await expect(page.locator('form')).toHaveCount(0);
  await expect(page.getByTestId('support-email')).toHaveText(SUPPORT);
  const topics = page.getByRole('list', { name: 'Support topics' }).getByRole('listitem');
  await expect(topics).toHaveCount(6);
  const links = page.getByRole('list', { name: 'Support topics' }).locator('a[href^="mailto:"]');
  await expect(links).toHaveCount(6);
  const subjects: string[] = [];
  for (const href of await links.evaluateAll(anchors => anchors.map(anchor => anchor.getAttribute('href') ?? ''))) {
    const url = new URL(href);
    expect(url.protocol).toBe('mailto:');
    expect(decodeURIComponent(url.pathname)).toBe(SUPPORT);
    subjects.push(url.searchParams.get('subject') ?? '');
    expect(url.searchParams.get('body')).toBeTruthy();
  }
  expect(subjects).toEqual(['[FLUX general] General enquiry', '[FLUX technical] Technical support', '[FLUX bug] Bug report',
    '[FLUX feature] Feature suggestion', '[FLUX privacy] Privacy or account-data request', '[FLUX security] Security report']);
  const issues = page.getByRole('link', { name: /GitHub Issues/ });
  await expect(issues).toHaveCount(2);
  await expect(issues.first()).toHaveAttribute('href', 'https://github.com/ShubhJain09/FLUX/issues');
  await expect(page.getByText(/Never include passwords/)).toBeVisible();
  await expect(page.getByText(/Private channel only/)).toHaveCount(2);
});

test('the same support address is used on Privacy, Terms and Help, and no personal data is exposed', async ({ page }) => {
  for (const path of ['/privacy', '/terms', '/help', '/contact']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator(`a[href^="mailto:${SUPPORT}"]`).first()).toBeVisible();
    // The approved support mailbox is the only email address a public page may show.
    const emails = new Set((await page.content()).match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g) ?? []);
    expect([...emails], `${path} shows only the support address`).toEqual([SUPPORT]);
  }
});

test('sign-up shows the Terms and Privacy notice with working public links', async ({ page }) => {
  await page.goto('/signup');
  await expect(page.getByText('By creating an account, you agree to our Terms & Conditions and acknowledge our Privacy Policy.')).toBeVisible();
  const form = page.locator('form');
  await form.getByRole('link', { name: 'Terms & Conditions' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Terms & Conditions' })).toBeVisible();
  await page.goBack();
  await page.locator('form').getByRole('link', { name: 'Privacy Policy' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Privacy Policy' })).toBeVisible();
});

test('legal contents links and keyboard navigation work', async ({ page }) => {
  await page.goto('/privacy');
  await expect(page.getByRole('heading', { level: 1, name: 'Privacy Policy' })).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.locator(':focus')).toHaveText('Skip to content');
  await page.keyboard.press('Enter');
  await page.getByRole('navigation', { name: 'Contents' }).getByRole('link', { name: 'Retention and deletion' }).click();
  await expect(page).toHaveURL(/#retention$/);
  await expect(page.getByRole('heading', { name: /Retention and deletion/ })).toBeInViewport();
});

test('Studio remains protected while the new pages stay public', async ({ page }) => {
  await page.goto('/studio');
  await page.waitForURL(url => url.pathname === '/signin');
  await page.goto('/help');
  await expect(page.getByRole('heading', { level: 1, name: 'How can we help?' })).toBeVisible();
});

test('help search filters real articles, shows an empty state and clears with Escape', async ({ page }) => {
  await page.goto('/help');
  const search = page.getByLabel('Search help');
  const status = page.locator('#help-search-status');
  await expect(status).toContainText('31 articles');
  await search.fill('blackout');
  await expect(status).not.toContainText('31 articles');
  await expect(page.locator('summary', { hasText: /observability/i }).first()).toBeVisible();
  await expect(page.locator('summary', { hasText: /Creating junctions/ })).toHaveCount(0);
  await search.fill('zzqx-nonexistent');
  await expect(page.getByText(/No articles match/)).toBeVisible();
  await expect(page.getByRole('main').getByRole('link', { name: /contact/i }).first()).toBeVisible();
  await search.press('Escape');
  await expect(search).toHaveValue('');
  await expect(status).toContainText('31 articles');
});

test('help articles and FAQs expand, and deep links open the target', async ({ page }) => {
  await page.goto('/help');
  const faq = page.locator('details').filter({ hasText: /Are the traffic numbers real/i }).first();
  await faq.locator('summary').click();
  await expect(faq).toHaveAttribute('open', '');
  const article = page.locator('details').filter({ hasText: /Verification by substitution/ }).first();
  await article.locator('summary').click();
  await expect(article).toHaveAttribute('open', '');
  const id = await article.getAttribute('id');
  if (id) {
    await page.goto(`/help#${id}`);
    await expect(page.locator(`[id="${id}"]`)).toHaveAttribute('open', '');
  }
});
