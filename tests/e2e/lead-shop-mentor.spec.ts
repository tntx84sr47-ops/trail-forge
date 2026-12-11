import { test, expect } from '@playwright/test';
import { launch, tap, centerOf, settled, bootSettled } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** G-7 at 956x440 by a real tap: a child beside an adult at the counter. The adult is a second (faked) online member standing at the
 *  stall; the child taps "Stand beside — learn" and shows as the apprentice 🎓. EN + RU. */
const VP = { width: 956, height: 440 };
async function tapSel(page: any, cdp: any, sel: string) {
  await page.waitForSelector(sel, { state: 'visible', timeout: 20_000 });
  await settled(page, sel);
  await tap(cdp, await centerOf(page, sel), 90);
}

for (const loc of ['en', 'ru'] as const) {
  test(`mentor mode at the counter by a real tap (${loc})`, async () => {
    test.setTimeout(240_000);
    const { browser, page, cdp } = await launch(VP);
    if (loc === 'ru') {
      await page.evaluate(() => localStorage.setItem('tf.locale', 'ru'));
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 90_000 });
      await bootSettled(page); // the camp placement after a reload lands late: wait until the hero stops moving
    }
    await page.evaluate(() => {
      document.getElementById('tutSkip')?.click();
      const tf = (window as any).__tf;
      const st = tf.state;
      if (st.quests?.scenes) st.quests.scenes.length = 0;
      if (st.story) st.story.card = null;
      tf.command({ type: 'setQuality', q: 'low' });
      const p = st.player.position;
      st.players[st.activeId].profile = 'child';
      tf.game.addPlayer('dad', { profile: 'adult', char: 'jacqueline' });
      st.slices.dad.player.position.x = p.x + 2;
      st.slices.dad.player.position.z = p.z;
      st.builds.push({ uid: 'e2e_mn', id: 'crate', mat: 'wood', x: p.x + 1.5, y: p.y, z: p.z, rot: 0, owner: 'dad', access: 'family', store: { slots: [{ id: 'wood', qty: 10 }] },
        shop: { name: 'Wood', prices: {}, till: 0, sold: 0, acc: {}, t: st.simTime, stand: 'dad' } });
      window.dispatchEvent(new CustomEvent('tf:shop', { detail: 'e2e_mn' }));
    });
    await page.waitForSelector('#tf-shop [data-sh-stander]', { timeout: 20_000 });
    await tapSel(page, cdp, '#tf-shop [data-sh-stand]'); // the kid joins as the apprentice
    await page.waitForSelector('#tf-shop [data-sh-app]', { timeout: 20_000 });
    const app = await page.evaluate(() => (window as any).__tf.state.builds.find((b: any) => b.uid === 'e2e_mn').shop.app);
    expect(app).toBe(await page.evaluate(() => (window as any).__tf.state.activeId));
    await expect(page.locator('#tf-shop [data-sh-stand]')).toContainText(loc === 'ru' ? 'Уйти' : 'Leave');
    const lay = await page.evaluate(() => (document.querySelector('#tf-shop') as HTMLElement).getBoundingClientRect().bottom);
    expect(lay).toBeLessThanOrEqual(VP.height + 0.5);
    await page.screenshot({ path: `docs/shots/lead-shop-mentor-${loc}-956x440.png` });
    await tapSel(page, cdp, '#tf-shop [data-sh-stand]');
    await page.waitForFunction(() => !(window as any).__tf.state.builds.find((b: any) => b.uid === 'e2e_mn').shop.app, null, { timeout: 20_000 });
    await browser.close();
  });
}
