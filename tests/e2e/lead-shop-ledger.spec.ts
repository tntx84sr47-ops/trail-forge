import { test, expect } from '@playwright/test';
import { launch, tap, centerOf, settled, bootSettled } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** G-9: the owner taps 📒 Ledger in his stall window at 956x440 and reads income, costs and best sellers in plain words. EN + RU. */
const VP = { width: 956, height: 440 };
async function tapSel(page: any, cdp: any, sel: string) {
  await page.waitForSelector(sel, { state: 'visible', timeout: 20_000 });
  await settled(page, sel);
  await tap(cdp, await centerOf(page, sel), 90);
}

for (const loc of ['en', 'ru'] as const) {
  test(`the shop ledger by a real tap (${loc})`, async () => {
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
      st.builds.push({ uid: 'e2e_bk', id: 'crate', mat: 'wood', x: p.x + 1.5, y: p.y, z: p.z, rot: 0, owner: st.activeId, access: 'family', shopLvl: 1, store: { slots: [{ id: 'wood', qty: 20 }] },
        shop: { name: 'Wood & Rope', prices: {}, till: 85, sold: 31, acc: {}, t: st.simTime,
          book: { npc: 70, npcN: 25, fam: 24, famN: 6, cut: 8, up: 60, upMat: { plank: 30, stone: 10, rope: 6 }, items: { wood: 25, rope: 6 } } } });
      window.dispatchEvent(new CustomEvent('tf:shop', { detail: 'e2e_bk' }));
    });
    await tapSel(page, cdp, '#tf-shop [data-sh-book]');
    await page.waitForSelector('#tf-shop [data-sh-bk="income"]', { timeout: 20_000 });
    await expect(page.locator('#tf-shop [data-sh-bk="income"]')).toContainText('94');
    await expect(page.locator('#tf-shop [data-sh-bk="net"]')).toContainText('34');
    await expect(page.locator('#tf-shop [data-sh-bk="till"]')).toContainText('85');
    await expect(page.locator('#tf-shop [data-sh-top="wood"]')).toContainText('25');
    const lay = await page.evaluate(() => {
      const s = (document.querySelector('#tf-shop') as HTMLElement).getBoundingClientRect();
      const f = (document.querySelector('#tf-shop .w1-foot') as HTMLElement).getBoundingClientRect();
      const last = (document.querySelector('#tf-shop [data-sh-bk="till"]') as HTMLElement).getBoundingClientRect();
      const up = document.querySelector('#tf-shop .sh-up') as HTMLElement;
      return { bottom: s.bottom, fits: last.bottom <= f.top + 0.5, hs: up.scrollWidth - up.clientWidth };
    });
    expect(lay.bottom).toBeLessThanOrEqual(VP.height + 0.5);
    expect(lay.fits).toBe(true);
    expect(lay.hs).toBeLessThanOrEqual(1);
    await page.screenshot({ path: `docs/shots/lead-shop-ledger-${loc}-956x440.png` });
    await tapSel(page, cdp, '#tf-shop [data-sh-back]');
    await page.waitForSelector('#tf-shop [data-sh-row="wood"]', { timeout: 20_000 });
    await browser.close();
  });
}
