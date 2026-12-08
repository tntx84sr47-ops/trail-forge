import { test, expect } from '@playwright/test';
import { launch, tap, centerOf, settled } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** G-5: the owner upgrades his stall to a Shop with real taps at 956x440 — the card shows what it gives and needs (✓ / ✗),
 *  Build is live only when everything is there, then the crate window shows 16 shelves. EN + RU. */
const VP = { width: 956, height: 440 };
async function tapSel(page: any, cdp: any, sel: string) {
  await page.waitForSelector(sel, { state: 'visible', timeout: 20_000 });
  await settled(page, sel);
  await tap(cdp, await centerOf(page, sel), 90);
}

for (const loc of ['en', 'ru'] as const) {
  test(`stall → Shop upgrade by real taps (${loc})`, async () => {
    test.setTimeout(240_000);
    const { browser, page, cdp } = await launch(VP);
    if (loc === 'ru') {
      await page.evaluate(() => localStorage.setItem('tf.locale', 'ru'));
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 90_000 });
      await page.waitForTimeout(1200);
      await page.evaluate(() => { (window as any).__tf.goCamp(); });
      await page.waitForTimeout(1200);
    }
    await page.evaluate(() => {
      document.getElementById('tutSkip')?.click();
      const tf = (window as any).__tf;
      const st = tf.state;
      if (st.quests?.scenes) st.quests.scenes.length = 0;
      if (st.story) st.story.card = null;
      tf.command({ type: 'setQuality', q: 'low' });
      const v = st.villages[0];
      const x = v.center.x + 4;
      const z = v.center.z + v.radius + 8;
      st.player.position.x = x;
      st.player.position.z = z;
      st.player.position.y = tf.game.heightAt(x, z) + 1;
      st.coins = 200;
      st.skills ??= {};
      st.skills[st.activeId] = { ...(st.skills[st.activeId] ?? {}), xp: { smith: 35 } }; // rank 2 = Journeyman
      st.builds.push({ uid: 'e2e_up', id: 'crate', mat: 'wood', x: x + 1.5, y: st.player.position.y, z, rot: 0, owner: st.activeId, access: 'family', store: { slots: [{ id: 'wood', qty: 12 }] },
        shop: { name: '', prices: {}, till: 0, sold: 0, acc: {}, t: st.simTime } });
      st.inventory = st.inventory.filter((r: any) => !['plank', 'stone', 'rope'].includes(r.id));
      st.inventory.push({ id: 'plank', qty: 30 }, { id: 'stone', qty: 10 });
      window.dispatchEvent(new CustomEvent('tf:shop', { detail: 'e2e_up' }));
    });
    await page.waitForSelector('#tf-shop:not([hidden]) [data-sh-tier="stall"]', { state: 'attached', timeout: 20_000 });
    await tapSel(page, cdp, '#tf-shop [data-sh-upview]');
    await page.waitForSelector('#tf-shop .sh-up [data-sh-need="rope"].no', { timeout: 20_000 });
    // rope is missing: ✗ on its row, Build is off
    await expect(page.locator('#tf-shop [data-sh-build]')).toBeDisabled();
    await expect(page.locator('#tf-shop [data-sh-need="rank"]')).toHaveClass(/ok/);
    await expect(page.locator('#tf-shop [data-sh-gain="slots"]')).toContainText('16');
    // nothing is cut at 956x440: the card, its rows and the Build button are inside the viewport, no horizontal scroll
    const lay = await page.evaluate(() => {
      const s = (document.querySelector('#tf-shop') as HTMLElement).getBoundingClientRect();
      const b = (document.querySelector('#tf-shop [data-sh-build]') as HTMLElement).getBoundingClientRect();
      const up = document.querySelector('#tf-shop .sh-up') as HTMLElement;
      return { bottom: s.bottom, bb: b.bottom, bh: b.height, hs: up.scrollWidth - up.clientWidth };
    });
    expect(lay.bottom).toBeLessThanOrEqual(VP.height + 0.5);
    expect(lay.bb).toBeLessThanOrEqual(VP.height + 0.5);
    expect(lay.bh).toBeGreaterThanOrEqual(44);
    expect(lay.hs).toBeLessThanOrEqual(1);
    await page.screenshot({ path: `docs/shots/lead-shop-tiers-need-${loc}-956x440.png` });
    await page.evaluate(() => { (window as any).__tf.state.inventory.push({ id: 'rope', qty: 6 }); });
    await expect(page.locator('#tf-shop [data-sh-build]')).toBeEnabled({ timeout: 10_000 });
    await expect(page.locator('#tf-shop [data-sh-need="rope"]')).toHaveClass(/ok/);
    await page.screenshot({ path: `docs/shots/lead-shop-tiers-ready-${loc}-956x440.png` });
    const v0 = await page.evaluate(() => (window as any).__tf.state.villages[0].stock.coins);
    await tapSel(page, cdp, '#tf-shop [data-sh-build]');
    await expect.poll(() => page.evaluate(() => (window as any).__tf.state.builds.find((b: any) => b.uid === 'e2e_up').shopLvl)).toBe(1);
    const after = await page.evaluate(() => { const st = (window as any).__tf.state; return { coins: st.coins, village: st.villages[0].stock.coins, plank: st.inventory.filter((r: any) => r.id === 'plank' && r.g === undefined).reduce((a: number, r: any) => a + r.qty, 0) }; });
    expect(after.coins).toBe(140);
    expect(after.village).toBe(v0 + 60);
    expect(after.plank).toBe(0);
    await page.waitForSelector('#tf-shop [data-sh-tier="shop"]', { state: 'attached', timeout: 20_000 });
    await page.screenshot({ path: `docs/shots/lead-shop-tiers-done-${loc}-956x440.png` });
    // the crate window now counts 16 shelves
    await tapSel(page, cdp, '#tf-shop [data-sh-stock]');
    await page.waitForSelector('#w1-crate:not([hidden])', { timeout: 20_000 });
    await expect(page.locator('#w1-crate .w1-col.crate h4 i')).toHaveText('1/16');
    await browser.close();
  });
}
