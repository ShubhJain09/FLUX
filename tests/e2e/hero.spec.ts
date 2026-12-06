import { expect, test, type Page } from '@playwright/test';
import path from 'node:path';
import licensedManifest from '../../public/media/hero/scenes.json' with { type: 'json' };

const FIXTURES = path.resolve('tests/fixtures/media/hero');
const MANIFEST_URL = /\/media\/hero\/(?:scenes|still)\.json$/;
/** Share of the phone still's height taken by the character and coping (measured from the render's alpha: 14.9 %). */
const CHARACTER_SHARE = 0.15;

/** Serve the synthetic clips regardless of which local manifest the build selected. */
async function useFixtureMedia(page: Page, manifest = 'scenes.json') {
  await page.route('**/media/hero/*', route => {
    const pathname = new URL(route.request().url()).pathname;
    if (MANIFEST_URL.test(pathname)) return route.fulfill({ path: path.join(FIXTURES, manifest), contentType: 'application/json' });
    const name = path.basename(pathname);
    if (name.startsWith('missing')) return route.fulfill({ status: 404, body: '' });
    return route.fulfill({ path: path.join(FIXTURES, name) });
  });
}

/** Exercise still mode even in a checkout with footage installed. */
async function useEmptyManifest(page: Page) {
  await page.route(MANIFEST_URL, route => route.fulfill({ json: { version: 1, scenes: [] } }));
}

function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  return errors;
}

const progressOf = (page: Page, position: number) => page.locator('[aria-label="Hero scenes"] button').nth(position).locator('span[aria-hidden] span')
  .evaluate(element => Number((element as HTMLElement).style.transform.match(/scaleX\(([\d.]+)\)/)?.[1] ?? 0));

test.describe('hero without licensed footage (production default)', () => {
  test('matches the approved composition with no developer placeholders or dead controls', async ({ page }, info) => {
    await useEmptyManifest(page);
    const errors = collectErrors(page);
    const requests: string[] = [];
    page.on('request', request => requests.push(request.url()));
    await page.goto('/');
    const hero = page.locator('[data-component="Hero"]');
    await expect(hero).toHaveAttribute('data-media-mode', 'still');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('See the unseen flow.');
    await expect(page.getByText('Understand how cities move, even when parts of the picture are missing.')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1, name: 'See the unseen flow.' })).toBeVisible();
    await expect(page.locator('[data-layer="HeroContent"]').getByRole('link', { name: 'Open Studio' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Watch Demo' })).toBeVisible();
    // DECISIONS D7: without footage there is nothing to play, so no play button or scene selector.
    await expect(page.getByRole('button', { name: /background video/ })).toHaveCount(0);
    await expect(page.getByRole('group', { name: 'Hero scenes' })).toHaveCount(0);
    await expect(page.getByText(/Video layer|Mascot · 3D|Suggested:|Section migration pending/)).toHaveCount(0);
    await expect(page.locator('[data-layer="MascotStage"]')).toHaveAttribute('data-mode', 'still');

    const viewport = page.viewportSize()!;
    const metrics = await page.getByRole('heading', { level: 1 }).evaluate(element => ({
      size: parseFloat(getComputedStyle(element).fontSize), family: getComputedStyle(element).fontFamily,
      unseen: getComputedStyle(element.querySelector('span')!).backgroundImage, pageWidth: document.documentElement.scrollWidth }));
    expect(metrics.size).toBeCloseTo(Math.max(60, Math.min(156, viewport.width * 0.094)), 1);
    expect(metrics.family).toContain('Funnel Display');
    expect(metrics.unseen).toContain('repeating-linear-gradient');
    expect(metrics.pageWidth).toBe(viewport.width);
    expect(requests.every(url => new URL(url).origin === new URL(page.url()).origin)).toBe(true);
    expect(requests.some(url => url.includes('MascotCanvas'))).toBe(false);
    expect(errors).toEqual([]);
    await page.screenshot({ path: info.outputPath('hero-still.png') });
  });

  test('keyboard reaches every hero control in order with the coral focus ring', async ({ page }, info) => {
    test.skip(info.project.name === 'mobile-390', 'Desktop navigation order');
    await useEmptyManifest(page);
    await page.goto('/');
    // The account control resolves the (signed-out) session first; its "Sign in" link then joins the tab order.
    await expect(page.locator('[data-component="SiteNav"]').getByRole('link', { name: 'Sign in' })).toBeVisible();
    // Decorative arrows are aria-hidden, so both Open Studio links are named "Open Studio".
    const expected = ['Skip to content', 'FLUX home', 'Studio', 'Technology', 'Discover', 'About', 'Sign in', 'Open Studio', 'Open Studio', 'Watch Demo'];
    for (const name of expected) {
      await page.keyboard.press('Tab');
      const focused = page.locator(':focus');
      await expect(focused).toHaveAccessibleName(name);
      await expect(focused).toHaveCSS('outline-color', 'rgb(255, 122, 100)');
    }
  });
});

test.describe('hero with footage', () => {
  test('plays, shows real progress, advances, pauses and selects scenes', async ({ page }, info) => {
    test.skip(info.project.name === 'reduced-motion', 'Covered by the reduced-motion test');
    const errors = collectErrors(page);
    await useFixtureMedia(page);
    await page.goto('/');
    await expect(page.locator('[data-component="Hero"]')).toHaveAttribute('data-media-mode', 'media');
    const pause = page.getByRole('button', { name: 'Pause background video' });
    await expect(pause).toBeVisible();
    const scenes = page.getByRole('group', { name: 'Hero scenes' }).getByRole('button');
    await expect(scenes).toHaveCount(4);
    await expect(scenes.first()).toHaveAttribute('aria-pressed', 'true');
    const video = page.locator('[data-role="active"] video');
    await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.currentTime)).toBeGreaterThan(0.3);
    expect(await video.evaluate((element: HTMLVideoElement) => element.muted)).toBe(true);
    await expect.poll(() => progressOf(page, 0)).toBeGreaterThan(0.1);

    // Fixture scenes last 3 s, then crossfade to the next.
    await expect(scenes.nth(1)).toHaveAttribute('aria-pressed', 'true', { timeout: 6000 });
    await expect(page.locator('[data-layer="HeroMedia"] video')).toHaveCount(2);
    await expect(page.locator('[data-layer="HeroMedia"] video')).toHaveCount(1, { timeout: 3000 });

    await pause.click();
    await expect(page.getByRole('button', { name: 'Play background video' })).toBeVisible();
    const frozen = await progressOf(page, 1);
    await page.waitForTimeout(700);
    expect(await progressOf(page, 1)).toBeCloseTo(frozen, 3);

    await scenes.nth(3).click();
    await expect(scenes.nth(3)).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-role="active"]')).toHaveAttribute('data-scene', 'mumbai');
    await page.getByRole('button', { name: 'Play background video' }).click();
    await expect.poll(() => page.locator('[data-role="active"] video').evaluate((element: HTMLVideoElement) => !element.paused)).toBe(true);
    await page.screenshot({ path: info.outputPath('hero-media.png') });
    expect(errors).toEqual([]);
  });

  test('controls work from the keyboard', async ({ page }, info) => {
    test.skip(info.project.name === 'mobile-390', 'Keyboard test runs on desktop projects');
    await useFixtureMedia(page);
    await page.goto('/');
    const toggle = page.getByRole('button', { name: /background video/ });
    await toggle.focus();
    const before = await toggle.getAttribute('aria-label');
    await page.keyboard.press('Space');
    await expect(toggle).not.toHaveAttribute('aria-label', before!);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await expect(page.locator(':focus')).toHaveAccessibleName('02 Singapore');
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-role="active"]')).toHaveAttribute('data-scene', 'singapore');
  });

  test('pauses while off-screen and resumes when it returns', async ({ page }, info) => {
    test.skip(info.project.name === 'reduced-motion', 'No autoplay under reduced motion');
    await useFixtureMedia(page);
    await page.goto('/');
    const video = page.locator('[data-role="active"] video');
    await expect.poll(() => video.evaluate((element: HTMLVideoElement) => !element.paused)).toBe(true);
    await page.evaluate(() => window.scrollTo(0, document.querySelector('#top')!.getBoundingClientRect().height + 400));
    await expect.poll(() => page.locator('[data-role="active"] video').evaluate((element: HTMLVideoElement) => element.paused)).toBe(true);
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect.poll(() => page.locator('[data-role="active"] video').evaluate((element: HTMLVideoElement) => !element.paused)).toBe(true);
  });

  test('a missing file falls back to its poster and the cycle continues', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop-1440', 'One project is enough for the failure path');
    await useFixtureMedia(page, 'scenes-with-missing-file.json');
    await page.goto('/');
    await page.getByRole('button', { name: '04 Mumbai' }).click();
    const mumbai = page.locator('[data-scene="mumbai"]');
    await expect(mumbai).toHaveAttribute('data-status', 'error');
    expect(await mumbai.evaluate(element => getComputedStyle(element).backgroundImage)).toContain('test-mumbai-poster.webp');
    // Mumbai is the last scene, so the cycle wraps back to the first.
    await expect(page.locator('[data-role="active"]')).toHaveAttribute('data-scene', 'tokyo', { timeout: 6000 });
  });

  test('refused autoplay shows a paused state and plays after a click', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop-1440', 'One project is enough for the failure path');
    await page.addInitScript(() => {
      const play = HTMLMediaElement.prototype.play;
      let refused = false;
      HTMLMediaElement.prototype.play = function () {
        if (!refused) { refused = true; return Promise.reject(new DOMException('refused', 'NotAllowedError')); }
        return play.call(this);
      };
    });
    await useFixtureMedia(page);
    await page.goto('/');
    const play = page.getByRole('button', { name: 'Play background video' });
    await expect(play).toBeVisible();
    await play.click();
    await expect.poll(() => page.locator('[data-role="active"] video').evaluate((element: HTMLVideoElement) => !element.paused)).toBe(true);
  });

  test('reduced motion starts paused on the poster with no animation', async ({ page }, info) => {
    test.skip(info.project.name !== 'reduced-motion', 'Reduced-motion project only');
    await useFixtureMedia(page);
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Play background video' })).toBeVisible();
    await page.waitForTimeout(600);
    expect(await page.locator('[data-role="active"] video').evaluate((element: HTMLVideoElement) => element.paused)).toBe(true);
    expect(await progressOf(page, 0)).toBe(0);
    await expect(page.locator('[data-layer="HeroControls"] a span span')).toHaveCSS('animation-name', 'none');
    await expect(page.locator('[data-layer="MascotStage"]')).toHaveAttribute('data-mode', 'still');
    await page.screenshot({ path: info.outputPath('hero-reduced-motion.png') });
  });
});

test.describe('installed licensed footage', () => {
  test('plays the verified scenes with position numbering, credits and a matching character look', async ({ page, request }, info) => {
    test.skip(info.project.name === 'reduced-motion', 'Reduced motion starts paused');
    test.skip(process.env.FLUX_TEST_LICENSED_MEDIA !== '1', 'Optional local check. Set FLUX_TEST_LICENSED_MEDIA=1 after installing the licensed media.');
    const manifestResponse = await request.get('/media/hero/scenes.json');
    expect(manifestResponse.ok()).toBe(true);
    expect(await manifestResponse.json()).toEqual(licensedManifest);
    const { scenes } = licensedManifest;
    for (const scene of scenes) {
      const assets = [...scene.sources, ...scene.compactSources, { src: scene.poster, type: 'image/webp' }];
      for (const { src, type } of assets) {
        const response = await request.head(`/media/hero/${src}`);
        expect(response.ok(), src).toBe(true);
        expect(response.headers()['content-type']?.split(';')[0], src).toBe(type);
      }
    }
    await page.goto('/');
    const buttons = page.getByRole('group', { name: 'Hero scenes' }).getByRole('button');
    await expect(buttons).toHaveCount(scenes.length);
    await expect(buttons.first()).toHaveAccessibleName(/^01 /);
    for (const scene of scenes) expect(scene.credit.author && scene.credit.licence && scene.credit.url).toBeTruthy();
    await expect.poll(() => page.locator('[data-role="active"] video').evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0.3);
    await buttons.nth(1).click();
    await expect(page.locator('[data-role="active"]')).toHaveAttribute('data-scene', scenes[1].id);
    await expect(page.locator('[data-layer="MascotStage"] img:not([data-hidden])')).toHaveAttribute('data-look', scenes[1].id);
    await page.waitForTimeout(1500);
    await expect(page.locator('[data-layer="HeroMedia"] video')).toHaveCount(1);
    await page.screenshot({ path: info.outputPath('hero-licensed-footage.png') });
  });
});

test.describe('mobile layout', () => {
  test('nav, mascot, headline and controls never overlap; labels stay whole', async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile-390', 'Mobile project only');
    await useFixtureMedia(page);
    await page.goto('/');
    const box = (selector: string) => page.locator(selector).first().evaluate(element => { const r = element.getBoundingClientRect(); return { top: r.top, bottom: r.bottom }; });
    const nav = await box('header'), mascot = await box('[data-layer="MascotStage"]'), eyebrow = await box('[data-layer="HeroContent"] p');
    const cta = await box('[data-layer="HeroContent"] button'), controls = await box('[aria-label="Hero scenes"]');
    expect(mascot.top).toBeGreaterThanOrEqual(nav.bottom);
    // The parapet wall may pass behind the copy; the character and coping fill only the top CHARACTER_SHARE of the still.
    const still = await page.locator('[data-layer="MascotStage"] img:not([data-hidden])').evaluate(element => {
      const r = element.getBoundingClientRect(), img = element as HTMLImageElement;
      return { top: r.top, renderedHeight: r.width * img.naturalHeight / img.naturalWidth };
    });
    expect(still.top + still.renderedHeight * CHARACTER_SHARE).toBeLessThanOrEqual(eyebrow.top);
    expect(controls.top).toBeGreaterThan(cta.bottom);
    const truncated = await page.locator('[aria-label="Hero scenes"] button > span:first-child').evaluateAll(spans => spans.filter(span => span.scrollWidth > span.clientWidth).length);
    expect(truncated).toBe(0);
    await page.screenshot({ path: info.outputPath('hero-mobile.png') });
  });

  test('menu closes on Escape, returns focus and makes the page inert while open', async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile-390', 'Mobile project only');
    await page.goto('/');
    const menu = page.getByRole('button', { name: 'Menu' });
    await menu.tap();
    await expect(page.getByRole('button', { name: 'Close' })).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator(':focus')).toHaveText('Studio');
    await expect(page.locator('#page-content')).toHaveAttribute('inert', '');
    await page.keyboard.press('Escape');
    await expect(page.locator('#mobile-menu')).toHaveCount(0);
    await expect(page.locator(':focus')).toHaveText('Menu');
    await expect(page.locator('#page-content')).not.toHaveAttribute('inert');
  });
});

test.describe('3D mascot pipeline', () => {
  test('production shows the approved character still and ignores the development reference rig', async ({ page }, info) => {
    test.skip(!info.project.name.startsWith('desktop'), 'Desktop projects');
    const requests: string[] = [];
    page.on('request', request => requests.push(request.url()));
    await useEmptyManifest(page);
    await page.goto('/?mascot=reference');
    const stage = page.locator('[data-layer="MascotStage"]');
    await expect(stage).toHaveAttribute('data-mode', 'still');
    await expect(stage.locator('img:not([data-hidden])')).toHaveAttribute('src', /flux-character-hero-night/);
    await expect(stage.locator('canvas')).toHaveCount(0);
    await expect(stage.getByText(/Reference rig/)).toHaveCount(0);
    expect(requests.some(url => url.includes('MascotCanvas'))).toBe(false);
    // The hero environment is the original night-city still while licensed footage is pending.
    expect(await page.locator('[data-role="active"]').evaluate(element => getComputedStyle(element).backgroundImage)).toContain('flux-night-city-still');
    await page.screenshot({ path: info.outputPath('hero-character-still.png') });
  });

  test('without WebGL the stage keeps the still image', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop-1440', 'One project is enough');
    await page.addInitScript(() => {
      const getContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
        return /webgl/.test(type) ? null : (getContext as (...args: unknown[]) => RenderingContext | null).call(this, type, ...rest);
      } as typeof getContext;
    });
    await page.goto('/?mascotModel=/candidate.glb');
    const stage = page.locator('[data-layer="MascotStage"]');
    await expect(stage).toHaveAttribute('data-mode', 'still');
    await expect(stage.locator('img:not([data-hidden])')).toBeVisible();
    await expect(stage.locator('canvas')).toHaveCount(0);
  });

  test('a model that fails to load falls back to the still image', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop-1440', 'One project is enough');
    await page.goto('/?mascotModel=/missing-mascot.glb');
    const stage = page.locator('[data-layer="MascotStage"]');
    await expect(stage).toHaveAttribute('data-mode', 'still', { timeout: 10_000 });
    await expect(stage.locator('img:not([data-hidden])')).toBeVisible();
  });
});
