import { test, expect } from '@playwright/test';
import { SWIFT, APP } from './helpers/touch';
import { MATCHED_HEADER } from '../../shared/world/bench-contract.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * WORLD M1d: `?bench=1&golden=1` times the three Golden checkpoints in the web game (v2 seed 42, Lakeside + stable
 * loaded from the export), with the same frame stats and matched rows as the locked v1 bench. Software GL in the cloud:
 * the numbers prove the recorder, not a device.
 */
test('golden bench: matched rows for golden-camp, golden-river, golden-market', async () => {
  test.setTimeout(300_000);
  const { chromium } = await import('@playwright/test');
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const ctx = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await page.goto(`${APP}?gpu=1&bench=1&golden=1&secs=4&tier=medium`, { waitUntil: 'domcontentloaded' });
  // shot while the market point records (the spot is the same for every tier and run)
  await page.waitForFunction(() => /golden-market/.test(document.getElementById('benchOut')?.textContent ?? '') || (window as any).__tfBench?.done, null, { timeout: 240_000, polling: 300 });
  const g = await page.evaluate(() => ({ golden: (window as any).__tfGolden, worldV: (window as any).__tf.state.worldV, lake: (window as any).__tf.state.villages.find((v: any) => v.id === 'lakeside').buildings.filter((b: any) => b.id.startsWith('golden')).length }));
  expect(g.golden.ready).toBe(true);
  expect(g.worldV).toBe(2);
  expect(g.lake).toBeGreaterThan(10);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/shots/world-m1d-web-golden-market-bench-956x440.png' });
  await page.waitForFunction(() => (window as any).__tfBench?.done === true, null, { timeout: 240_000, polling: 1000 });
  const r = await page.evaluate(() => (window as any).__tfBench);
  console.log('M1d matched', JSON.stringify(r.matched));
  expect(r.matched).toHaveLength(3);
  const cols = (s: string) => s.split('|').length;
  r.matched.forEach((row: string, i: number) => {
    expect(cols(row)).toBe(cols(MATCHED_HEADER));
    expect(row).toContain(`| ${['golden-camp', 'golden-river', 'golden-market'][i]} | 4 |`);
  });
  await browser.close();
});
