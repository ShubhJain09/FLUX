import { expect, test } from '@playwright/test';

const fontFaces = [
  '600 24px "Funnel Display"',
  '400 24px "Funnel Sans"',
  '500 24px "Funnel Sans"',
  '600 24px "Funnel Sans"',
  '400 24px "IBM Plex Mono"',
  '500 24px "IBM Plex Mono"',
];

test('production verification page loads local fonts, approved marks and analytical states', async ({ page }, info) => {
  const requests: string[] = [];
  const failed: string[] = [];
  page.on('request', request => requests.push(request.url()));
  page.on('pageerror', error => failed.push(error.message));
  page.on('console', message => { if (message.type() === 'error') failed.push(message.text()); });
  page.on('response', response => { if (response.status() >= 400) failed.push(`HTTP ${response.status()} ${response.url()}`); });
  await page.goto('/design-tokens');
  const heading = page.getByRole('heading', { level: 1, name: 'Design tokens' });
  await expect(heading).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('img', { name: 'FLUX', exact: true }).first()).toBeVisible();
  await expect(page.locator('header svg').nth(0)).toHaveAttribute('viewBox', '0 0 100 100');
  await expect(page.locator('header svg').nth(1)).toHaveAttribute('viewBox', '0 0 326 100');
  await expect(page.locator('header svg').nth(0).locator('rect')).toHaveCSS('fill', 'rgb(255, 122, 100)');
  await expect(page.locator('header svg').nth(1).locator('[clip-path] path')).toHaveCount(2);
  const iconHref = await page.locator('link[rel=icon]').getAttribute('href');
  expect(iconHref).toBe('/flux-favicon.svg');
  expect((await page.request.get(iconHref!)).ok()).toBe(true);

  const fonts = await page.evaluate(async faces => {
    await document.fonts.ready;
    return Promise.all(faces.map(async face => (await document.fonts.load(face, 'Junction')).map(font => font.status)));
  }, fontFaces);
  expect(fonts).toEqual(fontFaces.map(() => ['loaded']));
  expect(new Set(requests.filter(url => url.endsWith('.woff2'))).size).toBe(6);
  expect(requests.every(url => new URL(url).origin === new URL(page.url()).origin)).toBe(true);

  const viewport = page.viewportSize()!;
  const expectedSize = Math.max(46, Math.min(100, viewport.width * .062));
  const expectedGutter = Math.max(20, Math.min(64, viewport.width * .04));
  const metrics = await heading.evaluate(element => ({
    font: getComputedStyle(element).fontFamily,
    size: parseFloat(getComputedStyle(element).fontSize),
    gutter: element.getBoundingClientRect().left,
    pageWidth: document.documentElement.scrollWidth,
  }));
  expect(metrics.font).toContain('Funnel Display');
  expect(metrics.size).toBeCloseTo(expectedSize);
  expect(metrics.gutter).toBeCloseTo(expectedGutter, 1);
  expect(metrics.pageWidth).toBe(viewport.width);

  const unresolved = page.getByText('Unresolved ?', { exact: true }).locator('..');
  await expect(unresolved.locator('path')).toHaveAttribute('stroke-dasharray', '6 7');
  await expect(unresolved.locator('path')).toHaveCSS('stroke', 'rgb(255, 200, 87)');
  expect(failed).toEqual([]);

  await page.screenshot({ path: info.outputPath('design-tokens.png'), fullPage: true });
});

test('disclosure works with keyboard, pointer and reduced-motion settings', async ({ page }, info) => {
  await page.goto('/design-tokens');
  const button = page.getByRole('button', { name: 'Show token details' });
  const details = page.locator('#token-details');
  await expect(details).toBeHidden();
  if (info.project.name === 'mobile-390') await button.tap();
  else {
    await page.keyboard.press('Tab');
    await expect(button).toBeFocused();
    await expect(button).toHaveCSS('outline-color', 'rgb(255, 122, 100)');
    await page.keyboard.press('Enter');
  }
  const hide = page.getByRole('button', { name: 'Hide token details' });
  await expect(hide).toHaveAttribute('aria-expanded', 'true');
  await expect(details).toBeVisible();
  await expect(details.getByRole('img', { name: 'FLUX' })).toBeVisible();
  await expect(hide).toHaveCSS('transition-duration', info.project.name === 'reduced-motion' ? '0s' : '0.2s, 0.2s');
  if (info.project.name === 'reduced-motion') {
    await page.screenshot({ path: info.outputPath('design-tokens-expanded.png'), fullPage: true });
  }
  await hide.click();
  await expect(details).toBeHidden();
});

test('brand and unresolved stroke remain visible in forced colours', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop-1440', 'Forced colours checked at the desktop baseline.');
  await page.emulateMedia({ forcedColors: 'active', colorScheme: 'light' });
  await page.goto('/design-tokens');
  const mark = page.locator('header svg').first();
  await expect(mark.locator('rect')).toBeVisible();
  const colours = await mark.evaluate(element => ({
    surface: getComputedStyle(element.querySelector('rect')!).fill,
    ink: getComputedStyle(element.querySelector('path')!).fill,
    text: getComputedStyle(document.body).color,
  }));
  expect(colours.surface).toBe(colours.text);
  expect(colours.ink).toBe(colours.text);
  await expect(page.getByText('Unresolved ?', { exact: true }).locator('..').locator('svg path')).toHaveAttribute('stroke-dasharray', '6 7');
  await page.screenshot({ path: info.outputPath('design-tokens-forced-colours.png'), fullPage: true });
});
