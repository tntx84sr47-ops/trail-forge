import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const tf = (page: any, fn: string) => page.evaluate(`(() => { const tf = window.__tf; return ${fn}; })()`);

test('R3.2: install hint never overlaps the tutorial or an open panel', async () => {
  test.setTimeout(120_000);
  const { page, browser } = await launch(undefined, '?pwahint=1');
  page.setDefaultTimeout(20_000);
  // fresh game: tutorial visible -> the hint must stay away even after its 600 ms timer
  await page.waitForFunction(() => !document.getElementById('tutorial')?.hidden);
  await page.waitForTimeout(6000);
  expect(await page.locator('#pwaHint').count()).toBe(0);

  await page.evaluate(() => (document.getElementById('tutSkip') as HTMLButtonElement | null)?.click());
  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'inventory' }));
  await page.waitForTimeout(6000);
  expect(await page.locator('#pwaHint').count(), 'panel open -> no hint').toBe(0);

  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
  await page.waitForSelector('#pwaHint', { timeout: 15_000 });
  // opening a window removes a shown hint at once
  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'inventory' }));
  await expect(page.locator('#pwaHint')).toHaveCount(0, { timeout: 5_000 });
  await browser.close();
});
