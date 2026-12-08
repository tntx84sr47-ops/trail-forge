/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap, centerOf } from './helpers/touch';

/** LEAD HORSE-2 stage 3: the Stable sheet from the mount bar — 8 slots, stats, put iron shoes on by real taps (speed goes up),
 *  take them off (back in the bag). Chromium + SwiftShader emulation, not a physical iPhone. */
for (const vp of [{ width: 956, height: 440 }, { width: 844, height: 390 }]) test(`stable: 8 slots, equip and take off by taps @${vp.width}x${vp.height}`, async () => {
  test.setTimeout(180_000);
  const { browser, page, cdp } = await launch(vp, '?jac=0');
  await page.evaluate(() => {
    const tf = (window as any).__tf; document.getElementById('tutSkip')?.click();
    setInterval(() => { tf.state.quests.scenes.length = 0; }, 100);
    tf.command({ type: 'callHorse' });
    tf.state.inventory.push({ id: 'iron_shoes', qty: 1, g: 2, dur: 160, uid: 'zz-shoes' });
  });
  await page.waitForSelector('#tf-horse-aa [data-ha="toggle"]', { state: 'visible', timeout: 20_000 });
  await tap(cdp, await centerOf(page, '#tf-horse-aa [data-ha="toggle"]'));
  await page.waitForSelector('#tf-horse-aa [data-ha="stable"]', { state: 'visible', timeout: 5000 });
  await page.waitForTimeout(700); // the bar unfolds and re-lays out before the button stops moving
  await tap(cdp, await centerOf(page, '#tf-horse-aa [data-ha="stable"]'));
  await page.waitForSelector('#tf-horse-stable.on .st-slot', { timeout: 5000 });
  expect(await page.locator('#tf-horse-stable .st-slot').count()).toBe(8);
  await tap(cdp, await centerOf(page, '#tf-horse-stable [data-slot="horseshoes"]'));
  await page.waitForSelector('#tf-horse-stable [data-put^="iron_shoes"]', { timeout: 5000 });
  if (vp.width === 956) await page.screenshot({ path: 'docs/shots/lead-horse/956x440-stable-pick.png' });
  await page.locator('#tf-horse-stable [data-put^="iron_shoes"]').scrollIntoViewIfNeeded();
  await tap(cdp, await centerOf(page, '#tf-horse-stable [data-put^="iron_shoes"]'));
  await page.waitForFunction(() => !!(window as any).__tf.state.horses.find((h: any) => h.tamed)?.gear?.horseshoes, null, { timeout: 5000 });
  expect(await page.evaluate(() => (window as any).__tf.state.inventory.some((r: any) => r.uid === 'zz-shoes'))).toBe(false);
  await page.waitForTimeout(400);
  if (vp.width === 956) await page.screenshot({ path: 'docs/shots/lead-horse/956x440-stable-worn.png' });
  await expect(page.locator('#tf-horse-stable .st-plus').first()).toBeVisible();
  await page.locator('#tf-horse-stable [data-off="horseshoes"]').scrollIntoViewIfNeeded();
  await tap(cdp, await centerOf(page, '#tf-horse-stable [data-off="horseshoes"]'));
  await page.waitForFunction(() => (window as any).__tf.state.inventory.some((r: any) => r.uid === 'zz-shoes'), null, { timeout: 5000 });
  await tap(cdp, await centerOf(page, '#tf-horse-stable [data-stx]'));
  await page.waitForFunction(() => !document.querySelector('#tf-horse-stable.on'), null, { timeout: 5000 });
  await browser.close();
});
