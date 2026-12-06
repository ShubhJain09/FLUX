import { expect, test } from '@playwright/test';

test('Studio refuses access with a clear message when sign-in is not configured', async ({ page }) => {
  await page.goto('/studio');
  await expect(page.getByRole('heading', { name: 'Sign-in is unavailable' })).toBeVisible();
  await expect(page.getByText(/Studio requires a FLUX account/)).toBeVisible();
  await expect(page.getByTestId('solve-status')).toHaveCount(0);
});

test('account pages explain that accounts are off and point back to the public site', async ({ page }) => {
  await page.goto('/signin');
  await expect(page.getByText('Accounts are not configured on this deployment')).toBeVisible();
  await expect(page.getByText(/guest/i)).toHaveCount(0);
  await page.goto('/workspace');
  await expect(page.getByText(/not configured/i).first()).toBeVisible();
});

test('the public homepage never loads the Firebase SDK', async ({ page }) => {
  const firebaseRequests: string[] = [];
  page.on('request', request => { if (/firebase|googleapis|identitytoolkit/.test(request.url())) firebaseRequests.push(request.url()); });
  await page.goto('/');
  await expect(page.locator('[data-component="SiteNav"]')).toBeVisible();
  await page.waitForTimeout(1500);
  expect(firebaseRequests).toEqual([]);
});

test('the media-free build shows the bundled still without playback controls', async ({ page }) => {
  const manifestResponse = page.waitForResponse(response => new URL(response.url()).pathname === '/media/hero/still.json');
  await page.goto('/');
  const manifest = await manifestResponse;
  expect(manifest.ok()).toBe(true);
  expect(await manifest.json()).toEqual({ version: 1, scenes: [] });
  await expect(page.getByRole('heading', { level: 1, name: 'See the unseen flow.' })).toBeVisible();
  await expect(page.locator('[data-component="Hero"]')).toHaveAttribute('data-media-mode', 'still');
  await expect(page.locator('[data-layer="HeroMedia"] [data-role="active"]')).toHaveCSS('--scene-poster', /flux-night-city-still.*\.webp/);
  await expect(page.locator('[data-layer="MascotStage"]')).toHaveAttribute('data-mode', 'still');
  await expect(page.locator('[data-layer="HeroMedia"] video')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /background video/ })).toHaveCount(0);
  await expect(page.getByRole('group', { name: 'Hero scenes' })).toHaveCount(0);
});
