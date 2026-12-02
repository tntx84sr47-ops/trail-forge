import { test, expect } from '@playwright/test';
import { launch, tap, centerOf } from './helpers/touch';

test('K2: progress survives backgrounding + reload; backup file downloads by a real tap', async () => {
  test.setTimeout(150_000);
  const { browser, page, cdp } = await launch({ width: 844, height: 390 });
  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
  await page.evaluate(() => {
    const s = (window as any).__tf.game.state;
    s.coins = 4242;
  });
  // going to the background must flush the save immediately
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForTimeout(800);
  const mirror = await page.evaluate(() => localStorage.getItem('tf.autosave.v1'));
  expect(mirror, 'sync mirror written on hide').toBeTruthy();

  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 90_000 });
  await page.waitForFunction(() => (window as any).__tf.game.state.coins === 4242, null, { timeout: 20_000 });

  // real tap: open the pause menu and download the backup file
  await page.evaluate(() => {
    const gate = document.getElementById('rotateGate');
    if (gate) (gate as HTMLElement).hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
  });
  await tap(cdp, await centerOf(page, '[data-act="menu"]'));
  await page.waitForSelector('[data-m="savefile"]');
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 15_000 }),
    (async () => {
      await page.locator('[data-m="savefile"]').scrollIntoViewIfNeeded();
      await tap(cdp, await centerOf(page, '[data-m="savefile"]'));
    })(),
  ]);
  expect(download.suggestedFilename().endsWith('.tfsave')).toBe(true);
  await browser.close();
});
