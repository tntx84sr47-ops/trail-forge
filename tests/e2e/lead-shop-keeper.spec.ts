import { test, expect } from '@playwright/test';
import { launch, tap, centerOf, settled } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** G-5b: the owner of a Shop hires a shopkeeper with a real tap in ⚙ Manage at 956x440; a villager walks to the counter and stands
 *  there; "Let him go" sends him home. EN + RU. */
const VP = { width: 956, height: 440 };
async function tapSel(page: any, cdp: any, sel: string) {
  await page.waitForSelector(sel, { state: 'visible', timeout: 20_000 });
  await settled(page, sel);
  await tap(cdp, await centerOf(page, sel), 90);
}

for (const loc of ['en', 'ru'] as const) {
  test(`hire a shopkeeper with a real tap; he stands at the counter (${loc})`, async () => {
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
      const x = v.center.x + 3;
      const z = v.center.z + v.radius + 6;
      st.player.position.x = x;
      st.player.position.z = z;
      st.player.position.y = tf.game.heightAt(x, z) + 1;
      st.player.yaw = Math.PI;
      st.builds.push({ uid: 'e2e_kp', id: 'crate', mat: 'wood', x, y: tf.game.heightAt(x, z + 2), z: z + 2, rot: Math.PI, owner: st.activeId, access: 'family', shopLvl: 1, store: { slots: [{ id: 'wood', qty: 20 }] },
        shop: { name: '', prices: {}, till: 0, sold: 0, acc: {}, t: st.simTime } });
      window.dispatchEvent(new CustomEvent('tf:shop', { detail: 'e2e_kp' }));
    });
    await page.waitForSelector('#tf-shop:not([hidden]) [data-sh-upview]', { timeout: 20_000 });
    await tapSel(page, cdp, '#tf-shop [data-sh-upview]');
    await page.waitForSelector('#tf-shop [data-sh-keeper="off"]', { timeout: 20_000 });
    await expect(page.locator('#tf-shop [data-sh-hire]')).toBeEnabled();
    await page.screenshot({ path: `docs/shots/lead-shop-keeper-manage-${loc}-956x440.png` });
    await tapSel(page, cdp, '#tf-shop [data-sh-hire]');
    await expect.poll(() => page.evaluate(() => !!(window as any).__tf.state.builds.find((b: any) => b.uid === 'e2e_kp').shop.keeper)).toBe(true);
    await page.waitForSelector('#tf-shop [data-sh-keeper="on"]', { timeout: 20_000 });
    // he walks to the counter. Headless software rendering runs the game at a few frames a second on CI-like boxes, so we first
    // check that he is heading there, then put him 4 m short of his spot (as if he had walked most of the way) and watch him arrive
    const d0 = await page.evaluate(() => { const st = (window as any).__tf.state; const b = st.builds.find((x: any) => x.uid === 'e2e_kp'); const n = st.npcs.find((x: any) => x.id === b.shop.keeper); return Math.hypot(n.x - b.x, n.z - b.z); });
    await expect.poll(() => page.evaluate(() => { const st = (window as any).__tf.state; const b = st.builds.find((x: any) => x.uid === 'e2e_kp'); const n = st.npcs.find((x: any) => x.id === b.shop.keeper); return Math.hypot(n.x - b.x, n.z - b.z); }), { timeout: 30_000 }).toBeLessThan(d0 - 0.1);
    await page.evaluate(() => { const st = (window as any).__tf.state; const b = st.builds.find((x: any) => x.uid === 'e2e_kp'); const n = st.npcs.find((x: any) => x.id === b.shop.keeper); n.x = b.x + 4; n.z = b.z - 3; });
    await expect.poll(async () => page.evaluate(() => {
      const st = (window as any).__tf.state;
      const b = st.builds.find((x: any) => x.uid === 'e2e_kp');
      const n = st.npcs.find((x: any) => x.id === b.shop.keeper);
      const sx = b.x + Math.sin(b.rot) * 1.3;
      const sz = b.z + Math.cos(b.rot) * 1.3;
      return Math.hypot(n.x - sx, n.z - sz);
    }), { timeout: 90_000, intervals: [1000] }).toBeLessThan(1);
    // the keeper row is fully inside the card (not under the footer) at 956x440
    const fit = await page.evaluate(() => { const r = (document.querySelector('#tf-shop [data-sh-keeper]') as HTMLElement).getBoundingClientRect(); const f = (document.querySelector('#tf-shop .w1-foot') as HTMLElement).getBoundingClientRect(); return r.bottom <= f.top + 0.5; });
    expect(fit).toBe(true);
    await page.screenshot({ path: `docs/shots/lead-shop-keeper-on-${loc}-956x440.png` });
    await tapSel(page, cdp, '#tf-shop [data-sh-back]');
    await tapSel(page, cdp, '#tf-shop [data-sh-close]');
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('tf:shop', { detail: 'e2e_kp' })));
    await tapSel(page, cdp, '#tf-shop [data-sh-upview]');
    await tapSel(page, cdp, '#tf-shop [data-sh-fire]');
    await expect.poll(() => page.evaluate(() => !!(window as any).__tf.state.builds.find((b: any) => b.uid === 'e2e_kp').shop.keeper)).toBe(false);
    await browser.close();
  });
}
