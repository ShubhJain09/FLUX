import { expect, test, type Page } from '@playwright/test';

// Studio runs against the production preview build (playwright.config.ts).
const SCENARIOS = [
  { id: 'unique', status: 'Exactly one solution' },
  { id: 'multiple', status: 'Multiple possible solutions' },
  { id: 'no-solution', status: 'No solution' },
  { id: 'infeasible', status: 'Physically infeasible' },
] as const;

function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    // Remote tile fetches can fail offline; the map degrades and those are not app errors.
    if (message.type() === 'error' && !/tiles\.openfreemap|Failed to load resource/.test(message.text())) {
      errors.push(message.text());
    }
  });
  return errors;
}

// Studio requires an account. Each test signs up a fresh user on the Auth emulator via the real
// sign-up page, which returns it to the requested Studio URL.
let accounts = 0;
async function signIn(page: Page, next = '/studio') {
  await page.goto(`/signup?next=${encodeURIComponent(next)}`);
  await page.getByLabel('Email').fill(`studio.${Date.now()}.${accounts++}.${Math.random().toString(36).slice(2, 7)}@example.com`);
  await page.getByLabel('Password', { exact: true }).fill('traffic-flow-2026');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.waitForURL(url => url.pathname === next.split('?')[0], { timeout: 20_000 });
  await expect(page.getByTestId('solve-status')).toBeVisible({ timeout: 20_000 });
}

async function openSchematicStudio(page: Page) {
  await page.addInitScript(() => localStorage.clear());
  await signIn(page);
  await page.getByRole('radio', { name: 'Schematic' }).click();
}

async function setMode(page: Page, mode: 'Model' | 'Solve' | 'Discover' | 'Blackout') {
  await page.getByRole('tab', { name: new RegExp(mode) }).click();
  await expect(page.getByRole('tab', { name: new RegExp(mode) })).toHaveAttribute('aria-selected', 'true');
}

test.describe('Studio', () => {
  test('signed-out Open Studio goes to sign-in, then returns to Studio after creating an account', async ({ page }) => {
    await page.goto('/');
    await page.locator('#studio').getByRole('link', { name: 'Open Studio' }).click();
    await page.waitForURL(url => url.pathname === '/signin');
    expect(new URL(page.url()).searchParams.get('next')).toBe('/studio');
    await expect(page.getByTestId('solve-status')).toHaveCount(0);
    await page.getByRole('link', { name: /Create an account/ }).click();
    expect(new URL(page.url()).searchParams.get('next')).toBe('/studio');
    await page.getByLabel('Email').fill(`cta.${Date.now()}@example.com`);
    await page.getByLabel('Password', { exact: true }).fill('traffic-flow-2026');
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByRole('heading', { name: 'Check your inbox' })).toBeVisible();
    await page.waitForURL(url => url.pathname === '/studio', { timeout: 15_000 });
    await expect(page.getByTestId('solve-status')).toBeVisible();
  });

  test('direct Studio access is gated, and a signed-in user re-enters directly after refresh', async ({ page }) => {
    await page.goto('/studio?project=abc');
    await page.waitForURL(url => url.pathname === '/signin');
    expect(new URL(page.url()).searchParams.get('next')).toBe('/studio?project=abc');
    await signIn(page, '/studio');
    await page.reload();
    await expect(page.getByTestId('solve-status')).toBeVisible();
    // Already signed in: the sign-in page forwards straight to the destination instead of showing the form.
    await page.goto('/signin?next=%2Fstudio');
    await page.waitForURL(url => url.pathname === '/studio');
    await expect(page.getByTestId('solve-status')).toBeVisible();
  });

  test('unsafe next destinations are ignored', async ({ page }) => {
    await signIn(page, '/studio');
    for (const next of ['https://evil.example/', '//evil.example/x', '/\\evil.example', 'javascript:alert(1)', '/signin', '/signup?next=/signin']) {
      await page.goto(`/signin?next=${encodeURIComponent(next)}`);
      // No forwarding: the signed-in notice is shown and we stay on this origin.
      await expect(page.getByRole('heading', { name: "You're signed in" })).toBeVisible();
      expect(new URL(page.url()).origin).toBe('http://127.0.0.1:4176');
      expect(new URL(page.url()).pathname).toBe('/signin');
    }
  });

  test('if sign-in cannot initialise, Studio shows an error with Retry and never opens unauthenticated', async ({ page }) => {
    let block = true;
    await page.route('**/assets/runtime-*.js', route => block ? route.abort('internetdisconnected') : route.continue());
    await page.goto('/studio');
    await expect(page.getByRole('heading', { name: "We couldn't reach sign-in" })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId('solve-status')).toHaveCount(0);
    block = false;
    await page.getByRole('button', { name: 'Retry' }).click();
    // Sign-in is reachable again: a signed-out visitor is sent to sign in, still headed for Studio.
    await page.waitForURL(url => url.pathname === '/signin');
    expect(new URL(page.url()).searchParams.get('next')).toBe('/studio');
  });

  test('signing out from Studio returns to sign-in', async ({ page }) => {
    await signIn(page, '/studio');
    await page.locator('header').getByRole('button', { name: /account|menu|open account/i }).last().click();
    await page.getByRole('menuitem', { name: 'Sign out' }).click();
    await page.waitForURL(url => url.pathname === '/signin');
    await page.goto('/studio');
    await page.waitForURL(url => url.pathname === '/signin');
  });

  for (const { id, status } of SCENARIOS) {
    test(`scenario ${id} reports "${status}" from the engine`, async ({ page }) => {
      const errors = collectErrors(page);
      await openSchematicStudio(page);
      await page.getByTestId('scenario-select').selectOption(id);
      await expect(page.getByTestId('solve-status').getByRole('heading')).toHaveText(status);
      await page.getByRole('button', { name: 'Verify by substitution' }).click();
      await expect(page.getByRole('region', { name: /verification/i })).toBeVisible();
      expect(errors).toEqual([]);
    });
  }

  test('multiple solutions never show a value for unresolved roads', async ({ page }) => {
    await openSchematicStudio(page);
    await page.getByTestId('scenario-select').selectOption('multiple');
    await expect(page.getByTestId('solve-status')).toContainText('c1 + s1 = 640');
    const schematic = page.locator('[data-component="SchematicCanvas"]');
    for (const road of ['c1', 'c2', 's1', 's2']) {
      await expect(schematic.getByText(new RegExp(`^${road} · \\?$`))).toBeVisible();
    }
  });

  test('verification verdicts never pass an unsolvable system', async ({ page }) => {
    await openSchematicStudio(page);
    await page.getByRole('button', { name: 'Verify by substitution' }).click();
    const verdict = page.getByTestId('verify-verdict');
    await expect(verdict).toContainText('PASS');
    await page.getByTestId('scenario-select').selectOption('no-solution');
    await expect(verdict).toContainText('No valid solution to verify');
    await expect(page.getByRole('region', { name: /verification/i })).toContainText('0 = −50');
    await page.getByTestId('scenario-select').selectOption('infeasible');
    await expect(verdict).toContainText('PASS · algebra');
  });

  test('a user-built network is solved, verified and reacts to edits', async ({ page }) => {
    const errors = collectErrors(page);
    await openSchematicStudio(page);
    await page.getByTestId('scenario-select').selectOption('blank');
    await expect(page.getByTestId('solve-status').getByRole('heading')).toHaveText('Empty network');
    await setMode(page, 'Model');
    const builder = page.getByRole('complementary', { name: 'Network builder' });
    for (let count = 0; count < 3; count++) await builder.getByRole('button', { name: 'Add junction' }).click();

    async function setFlow(field: string, index: number, value: string) {
      const input = builder.getByLabel(field).nth(index);
      await input.fill(value);
      await input.press('Enter');
    }
    await setFlow('Inflow veh/h', 0, '500');
    await setFlow('Outflow veh/h', 2, '500');
    for (const [from, to] of [['J1', 'J2'], ['J2', 'J3']]) {
      await builder.getByLabel('Source junction').selectOption(from);
      await builder.getByLabel('Destination junction').selectOption(to);
      await builder.getByRole('button', { name: 'Add road' }).click();
    }
    // Model mode shows inputs only: no classification and every unmeasured road reads "?".
    const status = page.getByTestId('solve-status').getByRole('heading');
    const schematic = page.locator('[data-component="SchematicCanvas"]');
    await expect(status).toHaveText('Not solved yet');
    await expect(schematic.getByText('r1 · ?', { exact: true })).toBeVisible();
    async function expectSolved(title: string) {
      await setMode(page, 'Solve');
      await expect(status).toHaveText(title);
      await setMode(page, 'Model');
    }
    await setMode(page, 'Solve');
    await expect(status).toHaveText('Exactly one solution');
    await expect(schematic.getByText('r1 · 500', { exact: true })).toBeVisible();
    await setMode(page, 'Model');

    // A contradicting reading turns the same network into "no solution"; clearing it restores the answer.
    const reading = builder.getByLabel(/Reading veh\/h/).first();
    await reading.fill('400');
    await reading.press('Enter');
    await expectSolved('No solution');
    await reading.fill('');
    await reading.press('Enter');
    await expectSolved('Exactly one solution');

    // Invalid input is rejected at the field and never reaches the solver.
    await setFlow('Inflow veh/h', 0, '-5');
    await expect(builder.getByText('Enter a finite number, 0 or more.')).toBeVisible();
    await expectSolved('Exactly one solution');

    await page.getByRole('button', { name: 'Verify by substitution' }).click();
    await expect(page.getByTestId('verify-verdict')).toContainText('PASS');
    expect(errors).toEqual([]);
  });

  test('sensor blackout turns a unique system into multiple solutions and back', async ({ page }) => {
    await openSchematicStudio(page);
    const status = page.getByTestId('solve-status').getByRole('heading');
    const inspector = page.getByRole('complementary', { name: 'Inspector' });
    await setMode(page, 'Blackout');
    await inspector.getByRole('button', { name: /Black out/ }).first().click();
    await expect(status).toHaveText('Multiple possible solutions');
    await inspector.getByRole('button', { name: /Restore/ }).first().click();
    await expect(status).toHaveText('Exactly one solution');
  });

  test('exports the network as JSON and imports it back unchanged', async ({ page }) => {
    await openSchematicStudio(page);
    await page.getByTestId('scenario-select').selectOption('infeasible');
    await page.getByRole('button', { name: 'File' }).click();
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export JSON' }).click()]);
    expect(download.suggestedFilename()).toBe('flux-bengaluru-cbd.json');
    const exported = JSON.parse(await (await import('node:fs/promises')).readFile((await download.path())!, 'utf8'));
    expect(exported.network.sensors.map((sensor: { reading: number }) => sensor.reading).sort()).toEqual([260, 700]);

    await page.getByTestId('scenario-select').selectOption('unique');
    await expect(page.getByTestId('solve-status').getByRole('heading')).toHaveText('Exactly one solution');
    await page.getByRole('button', { name: 'File' }).click();
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Import' }).click()]);
    await chooser.setFiles((await download.path())!);
    await expect(page.getByTestId('solve-status').getByRole('heading')).toHaveText('Physically infeasible');

    await page.getByRole('button', { name: 'File' }).click();
    const [badChooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Import' }).click()]);
    await badChooser.setFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{"version":2}') });
    await expect(page.getByRole('alert')).toContainText('not a FLUX Studio network');
    await expect(page.getByTestId('solve-status').getByRole('heading')).toHaveText('Physically infeasible');
  });

  test('Harbourside is fictional, schematic-only and matches the approved acceptance counts', async ({ page }) => {
    await openSchematicStudio(page);
    await page.getByTestId('scenario-select').selectOption('harbourside');
    const ledger = page.getByTestId('solve-status');
    await expect(ledger.getByRole('heading')).toHaveText('Multiple possible solutions');
    await expect(ledger).toContainText('15');
    await expect(ledger).toContainText('/ 22');
    await expect(page.locator('[data-component="PlaceTitle"]')).toContainText(/fictional/i);
    await expect(page.getByRole('radio', { name: '3D' })).toBeDisabled();
    await setMode(page, 'Discover');
    await expect(page.getByRole('complementary', { name: 'Inspector' })).toContainText('2 readings would resolve all 22');
  });

  test('ledger separates determined from physically valid and labels both ranks', async ({ page }) => {
    await openSchematicStudio(page);
    const ledger = page.getByTestId('solve-status');
    await page.getByTestId('scenario-select').selectOption('infeasible');
    await expect(ledger.getByRole('heading')).toHaveText('Physically infeasible');
    await expect(ledger.getByTestId('physically-valid')).toHaveText('4 of 6 physically valid · 2 break x ≥ 0');
    await expect(ledger).toContainText('Infeasible');
    await expect(ledger).toContainText('unknowns rank 4/4');
    await expect(ledger).toContainText('full system 6/6');
    await setMode(page, 'Model');
    await expect(ledger.getByRole('heading')).toHaveText('Not solved yet');
    await expect(ledger).toContainText('Not solved');
    await expect(ledger).not.toContainText('full system');
  });

  test('mode keys switch workspace modes', async ({ page }) => {
    await openSchematicStudio(page);
    // Focus rests on the Schematic radio after openSchematicStudio; shortcuts work from any button.
    for (const [key, mode] of [['1', 'Model'], ['3', 'Discover'], ['4', 'Blackout'], ['2', 'Solve']] as const) {
      await page.keyboard.press(key);
      await expect(page.getByRole('tab', { name: new RegExp(mode) })).toHaveAttribute('aria-selected', 'true');
    }
  });

  test('uses the schematic when only software WebGL is available', async ({ page }) => {
    // Headless Chromium renders WebGL in software (SwiftShader); the 3D map would freeze the page.
    await page.addInitScript(() => localStorage.clear());
    await signIn(page, '/studio');
    await expect(page.locator('[data-component="SchematicCanvas"]')).toBeVisible();
    await expect(page.getByText(/software WebGL/)).toBeVisible();
    await expect(page.getByTestId('solve-status').getByRole('heading')).toHaveText('Exactly one solution');
  });

  test('falls back to the schematic when map tiles cannot be reached', async ({ page }) => {
    await page.route('https://tiles.openfreemap.org/**', route => route.abort('internetdisconnected'));
    await page.addInitScript(() => localStorage.clear());
    await signIn(page, '/studio?map=force');
    await expect(page.getByText(/Map unavailable/)).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('[data-component="SchematicCanvas"]')).toBeVisible();
    await expect(page.getByTestId('solve-status').getByRole('heading')).toHaveText('Exactly one solution');
  });

  test('falls back to the schematic when WebGL is unavailable', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.clear();
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
        if (type.startsWith('webgl')) return null;
        return (original as (...args: unknown[]) => unknown).call(this, type, ...rest);
      } as typeof original;
    });
    await signIn(page, '/studio');
    await expect(page.getByText(/Map unavailable/)).toBeVisible();
    await expect(page.locator('[data-component="SchematicCanvas"]')).toBeVisible();
    await expect(page.getByTestId('solve-status').getByRole('heading')).toHaveText('Exactly one solution');
  });
});
