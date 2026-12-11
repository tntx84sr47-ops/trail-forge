import { test, expect } from '@playwright/test';
import { launch, tap, centerOf, settled, bootSettled } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** G-5c at 956x440 by real taps: (1) stand at the stall counter (button, "at the counter" chip, a sale trains the trade), (2) join a sawmill crew
 *  (button, helps the job, XP). EN + RU. */
const VP = { width: 956, height: 440 };
async function tapSel(page: any, cdp: any, sel: string) {
  await page.waitForSelector(sel, { state: 'visible', timeout: 20_000 });
  await page.evaluate((q: string) => (document.querySelector(q) as HTMLElement | null)?.scrollIntoView({ block: 'center' }), sel);
  await settled(page, sel);
  await tap(cdp, await centerOf(page, sel), 90);
}

for (const loc of ['en', 'ru'] as const) {
  test(`work shifts by a real tap (${loc})`, async () => {
    test.setTimeout(300_000);
    const { browser, page, cdp } = await launch(VP);
    if (loc === 'ru') {
      await page.evaluate(() => localStorage.setItem('tf.locale', 'ru'));
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 90_000 });
      await bootSettled(page); // the camp placement after a reload lands late: wait until the hero stops moving
    }
    await page.evaluate(() => {
      document.getElementById('tutSkip')?.click();
      setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
      const tf = (window as any).__tf;
      const st = tf.state;
      if (st.quests?.scenes) st.quests.scenes.length = 0;
      if (st.story) st.story.card = null;
      tf.command({ type: 'setQuality', q: 'low' });
      const v = st.villages[0];
      st.player.position.x = v.center.x;
      st.player.position.z = v.center.z;
      st.player.position.y = tf.game.heightAt(v.center.x, v.center.z) + 1;
      st.coins = 500;
      st.inventory = [{ id: 'wood', qty: 40 }];
      const p = st.player.position;
      st.builds.push({ uid: 'e2e_sh', id: 'crate', mat: 'wood', x: p.x + 1.5, y: p.y, z: p.z, rot: 0, owner: st.activeId, access: 'family', store: { slots: [{ id: 'wood', qty: 10 }] },
        shop: { name: 'Wood', prices: {}, till: 0, sold: 0, acc: {}, t: st.simTime } });
      window.dispatchEvent(new CustomEvent('tf:shop', { detail: 'e2e_sh' }));
    });
    // 1) the counter
    await tapSel(page, cdp, '#tf-shop [data-sh-stand]');
    await page.waitForSelector('#tf-shop [data-sh-stander]', { timeout: 20_000 });
    expect(await page.evaluate(() => (window as any).__tf.state.builds.find((b: any) => b.uid === 'e2e_sh').shop.stand)).toBe((await page.evaluate(() => (window as any).__tf.state.activeId)));
    await page.screenshot({ path: `docs/shots/lead-shop-shift-counter-${loc}-956x440.png` });
    await tapSel(page, cdp, '#tf-shop [data-sh-stand]');
    await page.waitForFunction(() => !(window as any).__tf.state.builds.find((b: any) => b.uid === 'e2e_sh').shop.stand, null, { timeout: 20_000 });
    await tapSel(page, cdp, '#tf-shop [data-sh-close]');
    // 2) the workshop crew
    await page.waitForSelector('#tf-sawmill-chip', { state: 'visible', timeout: 30_000 });
    await tapSel(page, cdp, '#tf-sawmill-chip');
    await tapSel(page, cdp, '#tf-sawmill [data-sm="shift"]');
    await page.waitForFunction(() => { const st = (window as any).__tf.state; return Object.values(st.market?.prod?.shift ?? {}).length === 1; }, null, { timeout: 20_000 });
    await expect(page.locator('#tf-sawmill [data-shift-card] button')).toContainText(loc === 'ru' ? 'Выйти' : 'Leave');
    const lay = await page.evaluate(() => {
      const s = (document.querySelector('#tf-sawmill') as HTMLElement).getBoundingClientRect();
      return { bottom: s.bottom, right: s.right };
    });
    expect(lay.bottom).toBeLessThanOrEqual(VP.height + 0.5);
    expect(lay.right).toBeLessThanOrEqual(VP.width + 0.5);
    await page.screenshot({ path: `docs/shots/lead-shop-shift-crew-${loc}-956x440.png` });
    await tapSel(page, cdp, '#tf-sawmill [data-sm="shift"]');
    await page.waitForFunction(() => Object.values((window as any).__tf.state.market?.prod?.shift ?? {}).length === 0, null, { timeout: 20_000 });
    await browser.close();
  });
}
