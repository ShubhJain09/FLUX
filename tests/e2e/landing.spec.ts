import { expect, test, type Page } from '@playwright/test';

/** Scroll so a ScrollStory block's centre sits on the focus line, then wait for the stage to settle. */
async function focusStage(page: Page, sectionId: string, index: number) {
  await page.evaluate(([id, i]) => {
    const block = document.querySelectorAll(`#${id} ol > li`)[i as number] as HTMLElement;
    const sticky = [...document.querySelectorAll(`#${id} *`)].find(el => getComputedStyle(el).position === 'sticky');
    const focus = () => innerWidth >= 900 || !sticky ? innerHeight / 2 : (sticky.getBoundingClientRect().bottom + innerHeight) / 2;
    for (let k = 0; k < 2; k++) { const r = block.getBoundingClientRect(); scrollTo({ top: scrollY + r.top + r.height / 2 - focus(), behavior: 'instant' }); }
  }, [sectionId, index]);
  await page.waitForTimeout(500);
}

test('every approved section is present, in order, with no placeholders', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto('/');
  const ids = await page.locator('main > section, footer').evaluateAll(nodes => nodes.map(node => node.id));
  expect(ids).toEqual(['top', 'blind-spots', 'technology', 'discover', 'xray', 'foundations', 'studio', 'about']);
  for (const title of ['Every city has blind spots.', 'Movement, understood.', 'What happens when a city goes blind?', 'Look beneath the surface.', 'No guesswork. Just relationships.', "There's more to movement than meets the eye."]) {
    await expect(page.getByRole('heading', { level: 2, name: title })).toBeVisible();
  }
  await expect(page.getByText(/migration pending/i)).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(page.viewportSize()!.width);
  expect(errors.filter(message => !/reduced motion/i.test(message))).toEqual([]);
});

test('Blind Spots stages follow scroll and show engine-derived statuses', async ({ page }) => {
  await page.goto('/');
  await focusStage(page, 'blind-spots', 2);
  await expect(page.locator('#blind-spots button[aria-current="step"]')).toContainText('Unresolved');
  await expect(page.locator('#blind-spots figcaption')).toContainText('derivable vs undetermined');
  await focusStage(page, 'blind-spots', 0);
  await expect(page.locator('#blind-spots figcaption')).toContainText('4 of 17 roads measured');
});

test('Movement stages drive the spatial stage and stay pinned', async ({ page }, info) => {
  await page.goto('/');
  for (const [index, tag] of [[0, '6 unknowns'], [1, 'unique'], [3, '1 free variable']] as const) {
    await focusStage(page, 'technology', index);
    await expect(page.locator('[data-component="ModelStage3D"]')).toContainText(tag);
  }
  const top = await page.locator('[data-component="ModelStage3D"]').evaluate(element => Math.round(element.getBoundingClientRect().top));
  expect(top).toBeGreaterThanOrEqual(info.project.name === 'mobile-390' ? 63 : 64);
});

test('the Blind City Experiment runs on the engine', async ({ page }, info) => {
  await page.goto('/');
  const section = page.locator('#discover');
  await section.scrollIntoViewIfNeeded();
  await expect(section.getByRole('status')).toHaveText('The whole network is visible.');
  const central = section.getByRole('button', { name: /Central sensor, online/ });
  if (info.project.name === 'mobile-390') await central.tap(); else await central.click();
  await expect(section.getByRole('status')).toHaveText('The city lost sight of 4 roads.');
  await expect(section.getByText('central + south = 640 veh/h together · split unknown')).toBeVisible();
  await section.getByRole('button', { name: 'Add a sensor on the south road' }).click();
  const input = section.locator('input');
  await input.fill('1e2');
  await section.getByRole('button', { name: 'Send reading' }).click();
  await expect(section.getByText('Enter a whole number from 0 to 900.')).toBeVisible();
  await input.fill('300');
  await section.getByRole('button', { name: 'Send reading' }).click();
  await expect(section.getByRole('status')).toHaveText('Visibility restored.');
  await section.getByRole('button', { name: 'How does this work?' }).click();
  await expect(section.getByText(/rank 6 of 6/i)).toBeVisible();
});

test('the Lens reads the engine and switches sensor mode', async ({ page }) => {
  await page.goto('/');
  const section = page.locator('#xray');
  await section.scrollIntoViewIfNeeded();
  await expect(section.getByText('6 of 6 roads')).toBeVisible();
  await section.getByRole('button', { name: /Central sensor offline/ }).click();
  await expect(section.getByText('2 of 6 roads')).toBeVisible();
  await section.getByRole('button', { name: 'Junction C' }).click();
  await expect(section.getByRole('img')).toHaveAttribute('aria-label', /JUNCTION C/i);
});

test('the incidence matrix shows engine values in the approved order', async ({ page }) => {
  await page.goto('/');
  const table = page.locator('[data-component="IncidenceMatrix"] table');
  await expect(table.locator('thead button')).toHaveText(['n1', 'n2', 'c1', 'c2', 's1', 's2']);
  await expect(table.locator('tbody th button')).toHaveText(['A', 'N', 'C', 'S', 'B']);
  await table.locator('tbody th button').first().focus();
  await expect(page.locator('[data-component="IncidenceMatrix"] [aria-live]')).toHaveText('A: n1 + c1 + s1 = 900');
});

test('the companion never covers a control and uses the approved character', async ({ page }, info) => {
  test.skip(!info.project.name.startsWith('desktop'), 'The dock appears at 760 px and wider');
  await page.goto('/');
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 900; y < height; y += 350) {
    await page.evaluate(top => scrollTo({ top, behavior: 'instant' }), y);
    await page.waitForTimeout(120);
    const overlap = await page.evaluate(() => {
      const dock = document.querySelector('[data-layer="CompanionDock"]:not([data-yielding])');
      if (!dock) return null;
      const box = dock.getBoundingClientRect();
      return [...document.querySelectorAll('main a[href], main button, main input')].map(element => element.getBoundingClientRect())
        .filter(rect => rect.width > 0 && rect.right > box.left && rect.left < box.right && rect.bottom > box.top && rect.top < box.bottom).length;
    });
    if (overlap !== null) expect(overlap, `dock overlaps a control at scroll ${y}`).toBe(0);
  }
  await expect(page.locator('[data-layer="CompanionDock"] img').first()).toHaveAttribute('src', /flux-character-face/);
});
