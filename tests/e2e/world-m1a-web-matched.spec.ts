import { test, expect } from '@playwright/test';
import { SWIFT, APP } from './helpers/touch';
import { MATCHED_HEADER } from '../../shared/world/bench-contract.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * WORLD M1a (owner APPLE-FIRST M1): the web bench also writes MATCHED rows — the same columns the Godot bench prints
 * (shared/world/bench-contract.ts) — and puts them into the Copy report. Software GL here: the numbers prove the
 * recorder, not a phone (only device rows count, docs/perf/DEVICE-2026-12.md).
 */
test('web bench: matched rows with the shared header, one per scene', async () => {
  test.setTimeout(300_000);
  const { chromium } = await import('@playwright/test');
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const ctx = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await page.goto(`${APP}?gpu=1&bench=1&secs=4&tier=medium&spots=camp,village`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => (window as any).__tfBench?.done === true, null, { timeout: 240_000, polling: 1000 });
  const r = await page.evaluate(() => (window as any).__tfBench);
  console.log('M1a matched', JSON.stringify(r.matched));
  expect(r.matched).toHaveLength(2);
  const cols = (s: string) => s.split('|').length;
  for (const row of r.matched) {
    expect(cols(row)).toBe(cols(MATCHED_HEADER));
    expect(row).toMatch(/\| web Chrome \| WebGL2 · /);
    expect(row).toMatch(/\| (camp|village) \| 4 \| \d+x\d+ \|/);
  }
  const out = await page.locator('#benchOut').textContent();
  expect(out).toContain(MATCHED_HEADER);
  await browser.close();
});
