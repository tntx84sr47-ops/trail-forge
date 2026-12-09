import { test, expect } from '@playwright/test';
import { launch, tap, centerOf, settled } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** G-3: the stall window with real taps at 956x440 — a customer buys; the owner opens a crate as a stall, stocks it, prices it, takes the till. */
const VP = { width: 956, height: 440 };
async function prep(page: any) {
  await page.evaluate(() => {
    const t = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (t.state.quests?.scenes) t.state.quests.scenes.length = 0;
    if (t.state.story) t.state.story.card = null;
    t.command({ type: 'setQuality', q: 'low' });
  });
}
async function tapSel(page: any, cdp: any, sel: string) {
  await page.waitForSelector(sel, { state: 'visible', timeout: 20_000 });
  await settled(page, sel);
  await tap(cdp, await centerOf(page, sel), 90);
}

test('a customer buys from a stranger\'s stall with real taps', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch(VP);
  await prep(page);
  await page.evaluate(() => {
    const t = (window as any).__tf;
    const p = t.state.player.position;
    t.state.coins = 100;
    t.state.builds.push({ uid: 'e2e_stall', id: 'crate', mat: 'wood', x: p.x + 1.5, y: p.y, z: p.z, rot: 0, owner: 'stranger', access: 'family', store: { slots: [{ id: 'wood', qty: 30 }, { id: 'axe', qty: 1, uid: 'e2e-axe', g: 3, dur: 40, by: 'stranger' }, { id: 'vegetables', qty: 5, g: 2 }] },
      shop: { name: 'Лавка Ани', prices: {}, till: 0, sold: 0, acc: {}, t: t.state.simTime } });
  });
  await tapSel(page, cdp, '#tf-stall-chip');
  await page.waitForSelector('#tf-shop:not([hidden]) [data-sh-buy="wood"]', { timeout: 20_000 });
  const price = await page.evaluate(() => Number((document.querySelector('[data-sh-buy="wood"]') as HTMLElement).dataset.shPrice));
  expect(price).toBeGreaterThan(0);
  // G-3b: the unique axe shows its grade and sells as itself
  await expect(page.locator('#tf-shop [data-sh-k="u:e2e-axe"] .it-grade')).toBeVisible();
  await expect(page.locator('#tf-shop [data-sh-k="vegetables@2"] .it-grade')).toBeVisible();
  await page.evaluate(() => { (window as any).__tf.state.coins = 300; });
  await page.evaluate(() => document.querySelector('#tf-shop .sh-list')?.scrollTo(0, 0));
  await page.screenshot({ path: 'docs/shots/lead-shop-buy-956x440.png' });
  await tapSel(page, cdp, '#tf-shop [data-sh-k="u:e2e-axe"] [data-sh-buy]');
  await expect.poll(() => page.evaluate(() => !!(window as any).__tf.state.inventory.find((r: any) => r.uid === 'e2e-axe' && r.g === 3 && r.dur === 40 && r.by === 'stranger'))).toBe(true);
  await page.evaluate(() => { (window as any).__tf.state.coins = 100; });
  await tapSel(page, cdp, '#tf-shop [data-sh-buy="wood"]');
  await expect.poll(() => page.evaluate(() => (window as any).__tf.state.coins)).toBe(100 - price);
  const st = await page.evaluate(() => { const b = (window as any).__tf.state.builds.find((x: any) => x.uid === 'e2e_stall'); return { till: b.shop.till, left: b.store.slots[0].qty, sold: b.shop.sold }; });
  expect(st).toMatchObject({ left: 29 });
  expect(st.till).toBeGreaterThanOrEqual(price);
  // one close control, >= 44px, inside the viewport
  const box = await page.evaluate(() => { const r = (document.querySelector('#tf-shop') as HTMLElement).getBoundingClientRect(); const x = (document.querySelector('#tf-shop [data-sh-close]') as HTMLElement).getBoundingClientRect(); return { bottom: r.bottom, top: r.top, w: x.width, h: x.height }; });
  expect(box.bottom).toBeLessThanOrEqual(VP.height + 0.5);
  expect(Math.min(box.w, box.h)).toBeGreaterThanOrEqual(44);
  await tapSel(page, cdp, '#tf-shop [data-sh-close]');
  await expect(page.locator('#tf-shop')).toBeHidden();
  await browser.close();
});

test('the owner opens a crate as a stall, stocks it, prices it and takes the till', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch(VP);
  await prep(page);
  await page.evaluate(() => {
    const t = (window as any).__tf;
    const p = t.state.player.position;
    t.state.builds.push({ uid: 'e2e_mine', id: 'crate', mat: 'wood', x: p.x + 1.5, y: p.y, z: p.z, rot: 0, owner: t.state.activeId, access: 'family' });
    t.state.inventory.push({ id: 'wood', qty: 20 });
    window.dispatchEvent(new CustomEvent('tf:crate', { detail: 'e2e_mine' }));
  });
  await tapSel(page, cdp, '#w1-crate [data-w1-shop]'); // Open stall
  await expect.poll(() => page.evaluate(() => !!(window as any).__tf.state.builds.find((b: any) => b.uid === 'e2e_mine').shop)).toBe(true);
  await tapSel(page, cdp, '#w1-crate [data-w1-put="wood"]'); // stock one wood through the crate window
  await expect.poll(() => page.evaluate(() => (window as any).__tf.state.builds.find((b: any) => b.uid === 'e2e_mine').store?.slots[0]?.qty ?? 0)).toBe(1);
  await tapSel(page, cdp, '#w1-crate [data-w1-shop]'); // now "Stall": go to the stall window
  await page.waitForSelector('#tf-shop:not([hidden]) [data-sh-row="wood"]', { timeout: 20_000 });
  const p0 = await page.evaluate(() => Number(document.querySelector('[data-sh-row="wood"] .sh-price')?.textContent?.replace(/\D/g, '')));
  await tapSel(page, cdp, '#tf-shop [data-sh-up="wood"]');
  await expect.poll(() => page.evaluate(() => Number(document.querySelector('[data-sh-row="wood"] .sh-price')?.textContent?.replace(/\D/g, '')))).toBe(p0 + 1);
  await page.screenshot({ path: 'docs/shots/lead-shop-owner-956x440.png' });
  const c0 = await page.evaluate(() => { const t = (window as any).__tf; t.state.builds.find((b: any) => b.uid === 'e2e_mine').shop.till = 7; return t.state.coins; });
  await tapSel(page, cdp, '#tf-shop [data-sh-take]');
  await expect.poll(() => page.evaluate(() => (window as any).__tf.state.coins)).toBe(c0 + 7);
  await tapSel(page, cdp, '#tf-shop [data-sh-upview]'); // G-5: Close stall lives in the owner's Manage card
  await tapSel(page, cdp, '#tf-shop [data-sh-closeshop]');
  await expect.poll(() => page.evaluate(() => !!(window as any).__tf.state.builds.find((b: any) => b.uid === 'e2e_mine').shop)).toBe(false);
  await browser.close();
});
