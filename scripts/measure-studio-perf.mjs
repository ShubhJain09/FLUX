// Studio map performance probe: npm run build && npm run preview, then: node scripts/measure-studio-perf.mjs <label>
// Needs a GPU-capable Chromium (Metal on macOS). Prints fps, p95 frame time and long tasks for two 3D scenarios.
/* global console, process, localStorage, window, PerformanceObserver, document, performance, requestAnimationFrame */
import { chromium } from '@playwright/test';
// Measures: time to map idle, frames per second while animating (5 s), long tasks, for 3D Solve views.
const label = process.argv[2] ?? 'run';
const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu'] });
const results = [];
for (const scenario of ['unique', 'multiple']) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.addInitScript(() => {
    localStorage.clear();
    window.__long = [];
    new PerformanceObserver(list => list.getEntries().forEach(e => window.__long.push(e.duration))).observe({ type: 'longtask', buffered: true });
  });
  const t0 = Date.now();
  await page.goto('http://127.0.0.1:4173/studio?map=force');
  await page.getByTestId('scenario-select').selectOption(scenario);
  await page.locator('.maplibregl-canvas').waitFor();
  await page.waitForFunction(() => document.querySelector('[data-map-ready]') || performance.now() > 9000, null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(4000);
  const ready = Date.now() - t0;
  const fps = await page.evaluate(() => new Promise(resolve => {
    let frames = 0; const start = performance.now(); const deltas = []; let last = start;
    function tick(now) { frames++; deltas.push(now - last); last = now; if (now - start < 5000) requestAnimationFrame(tick); else {
      deltas.sort((a, b) => a - b); resolve({ fps: Math.round(frames / ((now - start) / 1000)), p95FrameMs: Math.round(deltas[Math.floor(deltas.length * .95)]) }); } }
    requestAnimationFrame(tick);
  }));
  const long = await page.evaluate(() => ({ count: window.__long.length, maxMs: Math.round(Math.max(0, ...window.__long)) }));
  results.push({ label, scenario, msToSettled: ready, ...fps, longTasks: long });
  await page.close();
}
console.log(JSON.stringify(results));
await browser.close();
