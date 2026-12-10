/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap, centerOf } from './helpers/touch';

/** WORLD S-751d910: the broken horseshoe slot in the Stable has a «🔧 Repair» chip; one tap takes the shoes off the horse
 *  (same uid, into the bag), closes the Stable and opens the repair window with that piece selected. A whole piece has no chip.
 *  Chromium + SwiftShader emulation at 956x440, not a physical iPhone. */
test('stable: the Repair chip takes the broken piece off and opens repair on it', async () => {
  test.setTimeout(180_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?jac=0');
  await page.evaluate(() => {
    const tf = (window as any).__tf; document.getElementById('tutSkip')?.click();
    setInterval(() => { tf.state.quests.scenes.length = 0; }, 100);
    tf.command({ type: 'callHorse' });
    tf.state.inventory.push({ id: 'iron_shoes', qty: 1, g: 2, dur: 0, uid: 'zz-broken-shoes' });
    tf.state.inventory.push({ id: 'iron_stirrups', qty: 1, g: 1, dur: 50, uid: 'zz-good-stirrups' });
  });
  await page.waitForFunction(() => !!(window as any).__tf.state.horses.find((h: any) => h.tamed), null, { timeout: 20_000 });
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    tf.command({ type: 'horseGearOn', item: 'iron_shoes', uid: 'zz-broken-shoes' });
    tf.command({ type: 'horseGearOn', item: 'iron_stirrups', uid: 'zz-good-stirrups' });
  });
  await page.waitForFunction(() => { const h = (window as any).__tf.state.horses.find((x: any) => x.tamed); return !!h?.gear?.horseshoes && !!h?.gear?.stirrups; }, null, { timeout: 5000 });
  await page.waitForSelector('#tf-horse-aa [data-ha="toggle"]', { state: 'visible', timeout: 20_000 });
  await tap(cdp, await centerOf(page, '#tf-horse-aa [data-ha="toggle"]'));
  await page.waitForSelector('#tf-horse-aa [data-ha="stable"]', { state: 'visible', timeout: 5000 });
  await page.waitForTimeout(700);
  await tap(cdp, await centerOf(page, '#tf-horse-aa [data-ha="stable"]'));
  await page.waitForSelector('#tf-horse-stable.on .st-slot', { timeout: 5000 });
  const chip = page.locator('#tf-horse-stable [data-slot="horseshoes"] .st-fix');
  await expect(chip).toHaveCount(1);
  await expect(chip).toHaveText('🔧 Repair');
  await expect(page.locator('#tf-horse-stable [data-slot="stirrups"] .st-fix')).toHaveCount(0);
  const box = await chip.boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(28);
  await page.screenshot({ path: 'docs/shots/world-s751d910-horse-fix-en-956x440.png' });
  await tap(cdp, await centerOf(page, '#tf-horse-stable [data-slot="horseshoes"] .st-fix'));
  await page.waitForFunction(() => !document.querySelector('#tf-horse-stable.on'), null, { timeout: 5000 });
  const st = await page.evaluate(() => {
    const tf = (window as any).__tf; const h = tf.state.horses.find((x: any) => x.tamed);
    return { onHorse: !!h.gear?.horseshoes, stirrups: !!h.gear?.stirrups, inBag: tf.state.inventory.filter((r: any) => r.uid === 'zz-broken-shoes').length };
  });
  expect(st).toEqual({ onHorse: false, stirrups: true, inBag: 1 });
  await expect(page.locator('#itemsOv:not([hidden])').first()).toBeVisible({ timeout: 10_000 });
  await expect(page.locator('#itemsOv .rp-row.on')).toHaveCount(1);
  await expect(page.locator('#itemsOv .rp-row.on')).toHaveAttribute('data-rp-target', 'u:zz-broken-shoes');
  await page.screenshot({ path: 'docs/shots/world-s751d910-horse-fix-repair-956x440.png' });
  await browser.close();
});
