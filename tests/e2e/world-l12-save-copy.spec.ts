import { test, expect } from '@playwright/test';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * L12 / G43: the menu's save code gets a Copy button that copies the whole code; L12: a vertical swipe that starts
 * on the craft tabs row is no longer trapped (touch-action allows pan-y). Real CDP touches at 956x440 (emulation).
 */
test('save code Copy button copies the whole code; craft tabs allow vertical panning', async () => {
  test.setTimeout(200_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?world=1');
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    (window as any).__copied = '';
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (s: string) => void ((window as any).__copied = s) } });
  });
  await page.waitForTimeout(600);
  await tap(cdp, await centerOf(page, '[data-act="menu"]'), 70);
  await page.waitForSelector('#menu [data-m="save"]');
  await page.evaluate(() => document.querySelector('#menu [data-m="save"]')!.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(300);
  await tap(cdp, await centerOf(page, '#menu [data-m="save"]'), 70);
  await page.waitForSelector('#menu [data-copy-save]');
  // a second Save tap must not add a second button
  await page.evaluate(() => (document.querySelector('#menu [data-m="save"]') as HTMLElement).click());
  expect(await page.locator('#menu [data-copy-save]').count()).toBe(1);
  await page.evaluate(() => document.querySelector('#menu [data-copy-save]')!.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(300);
  await tap(cdp, await centerOf(page, '#menu [data-copy-save]'), 70);
  await expect.poll(() => page.evaluate(() => ((window as any).__copied as string).length)).toBeGreaterThan(1000);
  const same = await page.evaluate(() => (window as any).__copied === (window as any).__tf.game.state.saveCode);
  expect(same).toBe(true);
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'docs/shots/world-l12-save-copy-956x440.png' });

  // craft sheet: the tabs row allows vertical panning (was pan-x only: a swipe up on the tabs scrolled nothing)
  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
  await page.waitForTimeout(400);
  await tap(cdp, await centerOf(page, '[data-act="craft"]'), 90);
  await page.waitForSelector('.craft-sheet .cs-tabs');
  expect(await page.evaluate(() => getComputedStyle(document.querySelector('.craft-sheet .cs-tabs')!).touchAction)).toBe('pan-x pan-y');
  await browser.close();
});
