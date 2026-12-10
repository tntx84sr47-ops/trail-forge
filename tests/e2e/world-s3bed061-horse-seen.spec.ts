/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap, centerOf } from './helpers/touch';

/** WORLD S-3bed061: once the broken horseshoes were looked at in the Stable, a reload does not make the mount bar pulse red again;
 *  forgetting the device-local seen list brings the alert back (so the reload really kept the broken shoes).
 *  Chromium + SwiftShader emulation at 956x440, not a physical iPhone. */
test('mount bar: a broken piece already seen in the Stable stays quiet after a reload', async () => {
  test.setTimeout(300_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?jac=0');
  const quiet = () => page.evaluate(() => {
    const tf = (window as any).__tf; document.getElementById('tutSkip')?.click();
    setInterval(() => { tf.state.quests.scenes.length = 0; }, 100);
  });
  await quiet();
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    tf.command({ type: 'callHorse' });
    tf.state.inventory.push({ id: 'iron_shoes', qty: 1, g: 2, dur: 0, uid: 'zz-seen-shoes' });
  });
  await page.waitForFunction(() => !!(window as any).__tf.state.horses.find((h: any) => h.tamed), null, { timeout: 20_000 });
  await page.evaluate(() => (window as any).__tf.command({ type: 'horseGearOn', item: 'iron_shoes', uid: 'zz-seen-shoes' }));
  await expect(page.locator('#tf-horse-aa [data-ha="toggle"][data-gear-broken]')).toHaveCount(1, { timeout: 20_000 });
  // look at it in the Stable
  await tap(cdp, await centerOf(page, '#tf-horse-aa [data-ha="toggle"]'));
  await page.waitForSelector('#tf-horse-aa [data-ha="stable"]', { state: 'visible', timeout: 5000 });
  await page.waitForTimeout(700);
  await tap(cdp, await centerOf(page, '#tf-horse-aa [data-ha="stable"]'));
  await page.waitForSelector('#tf-horse-stable.on .st-slot', { timeout: 5000 });
  await tap(cdp, await centerOf(page, '#tf-horse-stable [data-stx]'));
  await page.waitForFunction(() => !document.querySelector('#tf-horse-stable.on'), null, { timeout: 5000 });
  await expect(page.locator('#tf-horse-aa [data-gear-broken]')).toHaveCount(0, { timeout: 5000 });
  const horseId = await page.evaluate(() => (window as any).__tf.state.horses.find((h: any) => h.tamed).id);
  expect(await page.evaluate((id) => localStorage.getItem('tf.horseGearSeen.' + id), horseId)).toContain('zz-seen-shoes');
  // flush the save the way backgrounding does, then reload
  const flushAndReload = async () => {
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.waitForTimeout(800);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 90_000 });
    await page.waitForFunction(() => { const h = (window as any).__tf.state.horses.find((x: any) => x.tamed); return h?.gear?.horseshoes?.dur === 0; }, null, { timeout: 20_000 });
    await quiet();
    await page.waitForSelector('#tf-horse-aa [data-ha="toggle"]', { state: 'visible', timeout: 30_000 });
    await page.waitForTimeout(1500);
  };
  await flushAndReload();
  await expect(page.locator('#tf-horse-aa [data-gear-broken]')).toHaveCount(0);
  await page.screenshot({ path: 'docs/shots/world-s3bed061-after-reload-956x440.png' });
  // control: without the stored list the same save alerts again
  await page.evaluate((id) => localStorage.removeItem('tf.horseGearSeen.' + id), horseId);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 90_000 });
  await quiet();
  await expect(page.locator('#tf-horse-aa [data-ha="toggle"][data-gear-broken]')).toHaveCount(1, { timeout: 30_000 });
  await browser.close();
});
