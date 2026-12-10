/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap, centerOf } from './helpers/touch';

/** WORLD S-2832a01 (+ S-8e8a72d: Family tag «Needs repair», Classic «Broken»): in Family mode the Stable's «🔧 Починить» chip has a bouncing 👇 the first time; after the first tap it is gone
 *  for good on this device. Outside Family mode there is no hint. Chromium + SwiftShader emulation at 956x440, not a physical iPhone. */
test('stable: Family mode shows a hint arrow on the repair chip until the first tap', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?jac=0');
  await page.evaluate(() => {
    const tf = (window as any).__tf; document.getElementById('tutSkip')?.click();
    setInterval(() => { tf.state.quests.scenes.length = 0; }, 100);
    tf.command({ type: 'callHorse' });
  });
  await page.waitForFunction(() => !!(window as any).__tf.state.horses.find((h: any) => h.tamed), null, { timeout: 20_000 });
  const breakShoes = (uid: string) => page.evaluate((u) => {
    const tf = (window as any).__tf;
    tf.state.inventory.push({ id: 'iron_shoes', qty: 1, g: 2, dur: 0, uid: u });
    tf.command({ type: 'horseGearOn', item: 'iron_shoes', uid: u });
  }, uid);
  const openStable = async () => {
    if (!(await page.locator('#tf-horse-aa [data-ha="stable"]').isVisible())) await tap(cdp, await centerOf(page, '#tf-horse-aa [data-ha="toggle"]'));
    await page.waitForSelector('#tf-horse-aa [data-ha="stable"]', { state: 'visible', timeout: 5000 });
    await page.waitForTimeout(700);
    await tap(cdp, await centerOf(page, '#tf-horse-aa [data-ha="stable"]'));
    await page.waitForSelector('#tf-horse-stable.on .st-fix', { timeout: 5000 });
  };
  const closeAll = async () => {
    await page.evaluate(() => { document.querySelector<HTMLElement>('#itemsOv:not([hidden]) .ov-x, #itemsOv:not([hidden]) [data-close], #itemsOv:not([hidden]) button[aria-label="close"]')?.click(); });
    await page.evaluate(() => { const o = document.getElementById('itemsOv'); if (o) o.hidden = true; });
  };
  // Classic first: no hint
  await page.evaluate(() => { (window as any).__tf.state.familyMode = false; });
  await breakShoes('zz-h1');
  await page.waitForSelector('#tf-horse-aa [data-ha="toggle"]', { state: 'visible', timeout: 20_000 });
  await openStable();
  await expect(page.locator('#tf-horse-stable .st-fix-hint')).toHaveCount(0);
  const tag = () => page.evaluate(() => {
    const b = document.querySelector('#tf-horse-stable [data-slot="horseshoes"]') as HTMLElement;
    return { tag: getComputedStyle(b, '::after').content, aria: b.getAttribute('aria-description') };
  });
  expect(await tag()).toEqual({ tag: '"Broken"', aria: 'Broken' }); // S-8e8a72d: Classic keeps the shared word
  await tap(cdp, await centerOf(page, '#tf-horse-stable [data-stx]'));
  await page.waitForFunction(() => !document.querySelector('#tf-horse-stable.on'), null, { timeout: 5000 });
  // Family: the hint is there, bouncing
  await page.evaluate(() => { (window as any).__tf.state.familyMode = true; });
  await page.waitForSelector('#hud.family', { state: 'attached', timeout: 5000 });
  await openStable();
  await expect(page.locator('#tf-horse-stable .st-fix-hint')).toHaveCount(1);
  const arrow = await page.evaluate(() => {
    const c = document.querySelector('#tf-horse-stable .st-fix-hint')!;
    const cs = getComputedStyle(c, '::before');
    return { content: cs.content, anim: cs.animationName };
  });
  expect(arrow.content).toContain('👇');
  expect(arrow.anim).toBe('tf-fix-hint');
  expect(await tag()).toEqual({ tag: '"Needs repair"', aria: 'Needs repair' }); // S-8e8a72d: the softer Family word
  await expect(page.locator('#tf-horse-stable .st-fix')).toHaveText('🔧 Repair');
  await page.screenshot({ path: 'docs/shots/world-s2832a01-fix-hint-956x440.png' });
  // first tap: repair opens, the flag is set
  await tap(cdp, await centerOf(page, '#tf-horse-stable .st-fix'));
  await expect(page.locator('#itemsOv:not([hidden])').first()).toBeVisible({ timeout: 10_000 });
  expect(await page.evaluate(() => localStorage.getItem('tf.horseFixHintDone'))).toBe('1');
  await closeAll();
  // another broken piece later: chip yes, hint no
  await breakShoes('zz-h2');
  await openStable();
  await expect(page.locator('#tf-horse-stable .st-fix')).toHaveCount(1);
  await expect(page.locator('#tf-horse-stable .st-fix-hint')).toHaveCount(0);
  await browser.close();
});
