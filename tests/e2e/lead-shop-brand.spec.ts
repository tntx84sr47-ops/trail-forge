import { test, expect } from '@playwright/test';
import { launch, tap, centerOf, settled, bootSettled } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** G-9b: from the 📒 Ledger the owner taps 🏷 Family brand, types a name, taps a colour and Save at 956x440; the name and colour then
 *  show on the shelf window head and in the family section of the Ledger. EN + RU. */
const VP = { width: 956, height: 440 };
async function tapSel(page: any, cdp: any, sel: string) {
  await page.waitForSelector(sel, { state: 'visible', timeout: 20_000 });
  await settled(page, sel);
  await tap(cdp, await centerOf(page, sel), 90);
}

for (const loc of ['en', 'ru'] as const) {
  test(`the family brand by a real tap (${loc})`, async () => {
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
      st.builds.push({ uid: 'e2e_br', id: 'crate', mat: 'wood', x: p.x + 1.5, y: p.y, z: p.z, rot: 0, owner: st.activeId, access: 'family', store: { slots: [{ id: 'wood', qty: 20 }] },
        shop: { name: 'Wood', prices: {}, till: 5, sold: 3, acc: {}, t: st.simTime } });
      window.dispatchEvent(new CustomEvent('tf:shop', { detail: 'e2e_br' }));
    });
    await tapSel(page, cdp, '#tf-shop [data-sh-book]');
    await tapSel(page, cdp, '#tf-shop [data-sh-brandview]');
    await page.waitForSelector('#tf-shop [data-sh-brandname]', { timeout: 20_000 });
    await page.fill('#tf-shop [data-sh-brandname]', 'Bedoev House');
    await tapSel(page, cdp, '#tf-shop [data-sh-color="3"]'); // a colour tap must keep the typed name
    await expect(page.locator('#tf-shop [data-sh-brandname]')).toHaveValue('Bedoev House');
    const lay = await page.evaluate(() => {
      const s = (document.querySelector('#tf-shop') as HTMLElement).getBoundingClientRect();
      const f = (document.querySelector('#tf-shop .w1-foot') as HTMLElement).getBoundingClientRect();
      const dots = [...document.querySelectorAll('#tf-shop [data-sh-color]')].map((d) => (d as HTMLElement).getBoundingClientRect());
      return { bottom: s.bottom, fits: dots.every((d) => d.bottom <= f.top + 0.5), min: Math.min(...dots.map((d) => Math.min(d.width, d.height))) };
    });
    expect(lay.bottom).toBeLessThanOrEqual(VP.height + 0.5);
    expect(lay.fits).toBe(true);
    expect(lay.min).toBeGreaterThanOrEqual(40);
    await page.screenshot({ path: `docs/shots/lead-shop-brand-form-${loc}-956x440.png` });
    await tapSel(page, cdp, '#tf-shop [data-sh-brandsave]');
    await page.waitForSelector('#tf-shop [data-sh-fam]', { timeout: 20_000 });
    await expect(page.locator('#tf-shop [data-sh-fam]')).toContainText('Bedoev House');
    const b = await page.evaluate(() => (window as any).__tf.state.market.brand);
    expect(b).toMatchObject({ name: 'Bedoev House', color: 3 });
    await page.screenshot({ path: `docs/shots/lead-shop-brand-book-${loc}-956x440.png` });
    await tapSel(page, cdp, '#tf-shop [data-sh-back]');
    await page.waitForSelector('#tf-shop [data-sh-brandtag]', { timeout: 20_000 });
    await expect(page.locator('#tf-shop [data-sh-brandtag]')).toContainText('Bedoev House');
    await page.screenshot({ path: `docs/shots/lead-shop-brand-shelf-${loc}-956x440.png` });
    await browser.close();
  });
}
