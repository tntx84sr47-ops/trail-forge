import { test, expect } from '@playwright/test';
import { launch, tap, centerOf, settled, bootSettled } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** G-4: the village board's Needs tab — a wish with its premium price, a real tap gives the goods, the village pays from its treasury. */
for (const loc of ['en', 'ru'] as const) {
  test(`village needs: give a wished-for good by a real tap (${loc})`, async () => {
    test.setTimeout(240_000);
    const VP = { width: 956, height: 440 };
    const { browser, page, cdp } = await launch(VP);
    if (loc === 'ru') {
      await page.evaluate(() => localStorage.setItem('tf.locale', 'ru'));
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 90_000 });
      await bootSettled(page); // the camp placement after a reload lands late: wait until the hero stops moving
      await page.evaluate(() => { (window as any).__tf.command({ type: 'setQuality', q: 'low' }); (window as any).__tf.goCamp(); });
      await page.waitForTimeout(1200); // goCamp settles before we move the player to the village
    }
    const w = await page.evaluate(() => {
      document.getElementById('tutSkip')?.click();
      const tf = (window as any).__tf;
      const st = tf.state;
      if (st.quests?.scenes) st.quests.scenes.length = 0;
      if (st.story) st.story.card = null;
      const v = st.villages[0];
      st.player.position.x = v.center.x;
      st.player.position.z = v.center.z;
      st.player.position.y = tf.game.heightAt(v.center.x, v.center.z) + 1;
      v.stock.coins = 1000;
      st.coins = 10;
      return null;
    });
    void w;
    const tapSel = async (sel: string) => {
      await page.waitForSelector(sel, { state: 'visible', timeout: 30_000 });
      await settled(page, sel);
      await tap(cdp, await centerOf(page, sel), 90);
    };
    await tapSel('#tf-board-chip');
    await tapSel('#tf-board [data-bt="needs"]');
    await page.waitForSelector('#tf-board [data-need]', { timeout: 20_000 });
    const item = await page.evaluate(() => (document.querySelector('#tf-board [data-need]') as HTMLElement).dataset.need!);
    await page.evaluate((item) => { (window as any).__tf.state.inventory.push({ id: item, qty: 5 }); }, item);
    await page.waitForSelector(`#tf-board [data-need="${item}"] [data-nd="give"][data-n="1"]:not([disabled])`, { timeout: 20_000 });
    await page.screenshot({ path: `docs/shots/lead-village-needs-${loc}-956x440.png` });
    const before = await page.evaluate((item) => { const st = (window as any).__tf.state; return { coins: st.coins, treasury: st.villages[0].stock.coins, have: st.inventory.filter((r: any) => r.id === item && r.uid === undefined && r.g === undefined).reduce((a: number, r: any) => a + r.qty, 0) }; }, item);
    await tapSel(`#tf-board [data-need="${item}"] [data-nd="give"][data-n="1"]`);
    await expect.poll(() => page.evaluate(() => (window as any).__tf.state.coins)).toBeGreaterThan(before.coins);
    const after = await page.evaluate((item) => { const st = (window as any).__tf.state; return { coins: st.coins, treasury: st.villages[0].stock.coins, have: st.inventory.filter((r: any) => r.id === item && r.uid === undefined && r.g === undefined).reduce((a: number, r: any) => a + r.qty, 0) }; }, item);
    expect(after.coins - before.coins).toBe(before.treasury - after.treasury); // paid from the village treasury, nothing minted
    expect(after.have).toBe(before.have - 1);
    await expect(page.locator(`#tf-board [data-need="${item}"] b`).first()).toContainText('1/');
    const box = await page.evaluate(() => { const r = (document.getElementById('tf-board') as HTMLElement).getBoundingClientRect(); return { top: r.top, bottom: r.bottom }; });
    expect(box.bottom).toBeLessThanOrEqual(VP.height + 0.5);
    await browser.close();
  });
}

/** G-6: the standing bar names the relation; an Elder's friend sees the council and chooses the first wish by a real tap. */
test('standing and the council seat by a real tap', async () => {
  test.setTimeout(240_000);
  const VP = { width: 956, height: 440 };
  const { browser, page, cdp } = await launch(VP);
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    const v = st.villages[0];
    st.player.position.x = v.center.x;
    st.player.position.z = v.center.z;
    st.player.position.y = tf.game.heightAt(v.center.x, v.center.z) + 1;
    v.relations.player = 85;
  });
  const tapSel = async (sel: string) => {
    await page.waitForSelector(sel, { state: 'visible', timeout: 30_000 });
    await settled(page, sel);
    await tap(cdp, await centerOf(page, sel), 90);
  };
  await tapSel('#tf-board-chip');
  await tapSel('#tf-board [data-bt="needs"]');
  await expect(page.locator('#tf-board [data-standing="4"]')).toBeVisible();
  await expect(page.locator('#tf-board [data-need]')).toHaveCount(4); // trusted: one more wish
  await page.evaluate(() => document.querySelector('#tf-board [data-council]')?.scrollIntoView({ block: 'center' }));
  const pick = await page.evaluate(() => (document.querySelector('#tf-board [data-nd="council"]:not([disabled])') as HTMLElement).dataset.item!);
  await page.screenshot({ path: 'docs/shots/lead-village-council-956x440.png' });
  await tapSel(`#tf-board [data-nd="council"][data-item="${pick}"]`);
  await expect.poll(() => page.evaluate(() => (document.querySelector('#tf-board [data-need]') as HTMLElement).dataset.need)).toBe(pick);
  await expect(page.locator('#tf-board [data-nd="council"]:not([disabled])')).toHaveCount(0);
  await browser.close();
});
