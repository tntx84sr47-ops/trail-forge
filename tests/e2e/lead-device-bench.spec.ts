import { test, expect } from '@playwright/test';
import { SWIFT, APP } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** WD-1: the device-run bench (?bench=1&secs=N&tier=..&spots=..) records per-scene FPS, 1 % low, worst frame, hitches, first/last third, and offers Copy / Share. Software GL here: the numbers prove the recorder, not a phone. */
test('bench run: custom seconds, one tier, chosen scenes, table rows and buttons', async () => {
  test.setTimeout(300_000);
  const { chromium } = await import('@playwright/test');
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const ctx = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await page.goto(`${APP}?gpu=1&bench=1&secs=5&tier=medium&spots=camp,village`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => (window as any).__tfBench?.done === true, null, { timeout: 240_000, polling: 1000 });
  const r = await page.evaluate(() => (window as any).__tfBench);
  expect(r.setup.secs).toBe(5);
  expect(r.setup.orbit).toBe(true);
  expect(r.tiers.map((t: any) => t.tier)).toEqual(['medium']);
  expect(r.tiers[0].points.map((p: any) => p.name).sort()).toEqual(['camp', 'village']);
  for (const p of r.tiers[0].points) {
    expect(p.frames).toBeGreaterThan(5);
    expect(p.low1Fps).toBeGreaterThan(0);
    expect(p.low1Fps).toBeLessThanOrEqual(p.fpsFirst + p.fpsLast + 1000);
    expect(p.worstMs).toBeGreaterThanOrEqual(p.p99Ms);
    expect(p.calls).toBeGreaterThan(0);
    expect(p.cpuMs).toBeGreaterThan(0); // WD-1: JS time per frame
    expect(['cpu', 'gpu', 'mixed']).toContain(p.bound);
    expect(p.pixelRatio).toBeGreaterThan(0);
  }
  expect(r.rows).toHaveLength(2);
  expect(r.rows[0]).toMatch(/^\| 956x440 @/);
  await expect(page.locator('#benchCopy')).toBeVisible();
  await expect(page.locator('#benchShare')).toBeVisible();
  await page.screenshot({ path: 'docs/shots/lead-device-bench-956x440.png' });
  await browser.close();
});

/** WD-1 A/B: &off=... hides one cost at a time (the triangle count drops) so the phone can show what the frame pays for. */
test('bench A/B switches: off=grass,undergrowth,trees,shadow lowers the camp triangle count', async () => {
  test.setTimeout(400_000);
  const { chromium } = await import('@playwright/test');
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const run = async (q: string) => {
    const ctx = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    await page.goto(`${APP}?gpu=1&bench=1&secs=4&tier=high&spots=camp${q}`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => (window as any).__tfBench?.done === true, null, { timeout: 300_000, polling: 1000 });
    const tris = await page.evaluate(() => (window as any).__tfBench.tiers[0].points[0].triangles as number);
    await ctx.close();
    return tris;
  };
  const base = await run('');
  const off = await run('&off=grass,undergrowth,trees,shadow');
  expect(off).toBeLessThan(base * 0.8);
  await browser.close();
});
