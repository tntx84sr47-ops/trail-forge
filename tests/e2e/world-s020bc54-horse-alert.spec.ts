/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap, centerOf } from './helpers/touch';

/** WORLD S-020bc54: a broken horse-gear piece makes the folded «🐴 Конь» chip and the 🐎 Stable button pulse red until the
 *  Stable is opened. Chromium + SwiftShader emulation at 956x440, not a physical iPhone. */
test('mount bar: broken horseshoes → chip + Stable button red until the Stable is opened', async () => {
  test.setTimeout(180_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?jac=0');
  await page.evaluate(() => {
    const tf = (window as any).__tf; document.getElementById('tutSkip')?.click();
    setInterval(() => { tf.state.quests.scenes.length = 0; }, 100);
    tf.command({ type: 'callHorse' });
    tf.state.inventory.push({ id: 'iron_shoes', qty: 1, g: 2, dur: 5, uid: 'zz-shoes' });
  });
  await page.waitForFunction(() => !!(window as any).__tf.state.horses.find((h: any) => h.tamed), null, { timeout: 20_000 });
  await page.evaluate(() => (window as any).__tf.command({ type: 'horseGearOn', item: 'iron_shoes', uid: 'zz-shoes' }));
  await page.waitForSelector('#tf-horse-aa [data-ha="toggle"]', { state: 'visible', timeout: 20_000 });
  // whole shoes: no alert
  await page.waitForTimeout(600);
  await expect(page.locator('#tf-horse-aa [data-gear-broken]')).toHaveCount(0);
  // the shoes wear out
  await page.evaluate(() => { const h = (window as any).__tf.state.horses.find((x: any) => x.tamed); h.gear.horseshoes.dur = 0; });
  await expect(page.locator('#tf-horse-aa [data-ha="toggle"][data-gear-broken]')).toHaveCount(1, { timeout: 5000 });
  expect(await page.locator('#tf-horse-aa [data-ha="toggle"]').getAttribute('aria-description')).toBe('Broken');
  // S-184f542: in Family mode the same alert says the soft word to screen readers; back in Classic, «Broken» again
  await page.evaluate(() => { (window as any).__tf.state.familyMode = true; });
  await expect(page.locator('#tf-horse-aa [data-ha="toggle"]')).toHaveAttribute('aria-description', 'Needs repair', { timeout: 5000 });
  await page.evaluate(() => { (window as any).__tf.state.familyMode = false; });
  await expect(page.locator('#tf-horse-aa [data-ha="toggle"]')).toHaveAttribute('aria-description', 'Broken', { timeout: 5000 });
  await page.screenshot({ path: 'docs/shots/world-s020bc54-chip-956x440.png' });
  await tap(cdp, await centerOf(page, '#tf-horse-aa [data-ha="toggle"]'));
  await page.waitForSelector('#tf-horse-aa [data-ha="stable"][data-gear-broken]', { state: 'visible', timeout: 5000 });
  await page.waitForTimeout(700);
  await page.screenshot({ path: 'docs/shots/world-s020bc54-bar-956x440.png' });
  // S-422c7db: no count with one broken piece; «2» when the stirrups break too (and it stays after the Stable was opened)
  await expect(page.locator('#tf-horse-aa [data-ha="stable"][data-gear-count]')).toHaveCount(0);
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    tf.state.inventory.push({ id: 'iron_stirrups', qty: 1, g: 1, dur: 0, uid: 'zz-stirrups' });
    tf.command({ type: 'horseGearOn', item: 'iron_stirrups', uid: 'zz-stirrups' });
  });
  await expect(page.locator('#tf-horse-aa [data-ha="stable"][data-gear-count="2"]')).toHaveCount(1, { timeout: 5000 });
  expect(await page.evaluate(() => getComputedStyle(document.querySelector('#tf-horse-aa [data-ha="stable"]')!, '::after').content)).toBe('"2"');
  await page.screenshot({ path: 'docs/shots/world-s422c7db-count-956x440.png' });
  await tap(cdp, await centerOf(page, '#tf-horse-aa [data-ha="stable"]'));
  await page.waitForSelector('#tf-horse-stable.on [data-slot="horseshoes"][data-broken]', { timeout: 5000 });
  // S-f888053: the Stable opens on the first broken slot (stirrups, left column) instead of its default (horseshoes)
  await expect(page.locator('#tf-horse-stable [data-slot="stirrups"].sel')).toHaveCount(1, { timeout: 5000 });
  await tap(cdp, await centerOf(page, '#tf-horse-stable [data-stx]'));
  await page.waitForFunction(() => !document.querySelector('#tf-horse-stable.on'), null, { timeout: 5000 });
  // seen in the Stable → quiet, even though the shoes are still broken
  await expect(page.locator('#tf-horse-aa [data-gear-broken]')).toHaveCount(0, { timeout: 5000 });
  await expect(page.locator('#tf-horse-aa [data-ha="stable"][data-gear-count="2"]')).toHaveCount(1);
  await page.waitForTimeout(500);
  await expect(page.locator('#tf-horse-aa [data-gear-broken]')).toHaveCount(0);
  await browser.close();
});
