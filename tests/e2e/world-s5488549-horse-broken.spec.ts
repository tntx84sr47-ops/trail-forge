/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap, centerOf } from './helpers/touch';

/** WORLD S-5488549: a worn horseshoe at 0 condition shows a red frame and «Сломано» / "Broken" in the Stable (like the Worn tab);
 *  a whole piece does not. Chromium + SwiftShader emulation at 956x440, not a physical iPhone. */
test('stable: a broken horseshoe is framed red with the word Broken', async () => {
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
  // the first tap can land while the bar is still settling: tap the folded chip again if it did not unfold
  for (let i = 0; i < 3 && !(await page.locator('#tf-horse-aa [data-ha="stable"]').isVisible()); i++) {
    await tap(cdp, await centerOf(page, '#tf-horse-aa [data-ha="toggle"]'));
    await page.waitForSelector('#tf-horse-aa [data-ha="stable"]', { state: 'visible', timeout: 3000 }).catch(() => {});
  }
  await page.waitForSelector('#tf-horse-aa [data-ha="stable"]', { state: 'visible', timeout: 5000 });
  await page.waitForTimeout(700);
  await tap(cdp, await centerOf(page, '#tf-horse-aa [data-ha="stable"]'));
  await page.waitForSelector('#tf-horse-stable.on .st-slot', { timeout: 5000 });
  await expect(page.locator('#tf-horse-stable [data-slot="horseshoes"][data-broken]')).toHaveCount(1);
  await expect(page.locator('#tf-horse-stable [data-slot="stirrups"][data-broken]')).toHaveCount(0);
  await expect(page.locator('#tf-horse-stable .st-slot[data-broken]')).toHaveCount(1);
  const look = await page.evaluate(() => {
    const b = document.querySelector('#tf-horse-stable [data-slot="horseshoes"]') as HTMLElement;
    return { tag: getComputedStyle(b, '::after').content, border: getComputedStyle(b).borderTopColor, aria: b.getAttribute('aria-description') };
  });
  expect(look.tag).toContain('Broken');
  expect(look.border).toBe('rgb(224, 69, 58)');
  expect(look.aria).toBe('Broken');
  await tap(cdp, await centerOf(page, '#tf-horse-stable [data-slot="stirrups"]')); // move the gold selection off the broken slot
  await page.waitForSelector('#tf-horse-stable [data-slot="stirrups"].sel', { timeout: 5000 });
  await page.screenshot({ path: 'docs/shots/world-s5488549-horse-broken-en-956x440.png' });
  const reopen = async () => {
    await tap(cdp, await centerOf(page, '#tf-horse-stable [data-stx]'));
    await page.waitForFunction(() => !document.querySelector('#tf-horse-stable.on'), null, { timeout: 5000 });
    await between();
    if (!(await page.locator('#tf-horse-aa [data-ha="stable"]').isVisible())) await tap(cdp, await centerOf(page, '#tf-horse-aa [data-ha="toggle"]'));
    await page.waitForSelector('#tf-horse-aa [data-ha="stable"]', { state: 'visible', timeout: 5000 });
    await page.waitForTimeout(700);
    await tap(cdp, await centerOf(page, '#tf-horse-aa [data-ha="stable"]'));
    await page.waitForSelector('#tf-horse-stable.on .st-slot', { timeout: 5000 });
  };
  // RU: the word follows the language switch (switched while the Stable is closed: the sheet covers the language button)
  let between = async () => { await tap(cdp, await centerOf(page, '[data-act="lang"]')); await page.waitForFunction(() => document.documentElement.lang === 'ru', null, { timeout: 5000 }); };
  await reopen();
  await page.waitForFunction(() => getComputedStyle(document.querySelector('#tf-horse-stable [data-slot="horseshoes"]')!, '::after').content.includes('Сломано'), null, { timeout: 5000 });
  await tap(cdp, await centerOf(page, '#tf-horse-stable [data-slot="stirrups"]'));
  await page.waitForSelector('#tf-horse-stable [data-slot="stirrups"].sel', { timeout: 5000 });
  await page.screenshot({ path: 'docs/shots/world-s5488549-horse-broken-ru-956x440.png' });
  // repaired (at a workbench, Stable closed) → no frame when it opens again
  between = async () => { await page.evaluate(() => { const h = (window as any).__tf.state.horses.find((x: any) => x.tamed); h.gear.horseshoes.dur = 100; }); };
  await reopen();
  await expect(page.locator('#tf-horse-stable .st-slot[data-broken]')).toHaveCount(0, { timeout: 5000 });
  await browser.close();
});
