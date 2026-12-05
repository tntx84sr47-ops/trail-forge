import { test, expect, type Page } from '@playwright/test';
import { launch, tap, centerOf } from './helpers/touch';

/**
 * ITEMS I9 at 956x440 with real CDP touches: plant a plot → bag → charcoal → "Fertilize the plot" → the plot ripens →
 * the Action button harvests (fiber as before + graded vegetables, toast names the grade) → bag → vegetables card shows the
 * grade and what eating gives → Eat → hunger up. EN, then the card in RU. Chromium/SwiftShader: browser correctness, not a phone.
 */
const VP = { width: 956, height: 440 };
type TF = { state: any; command: (c: unknown) => boolean }; // eslint-disable-line @typescript-eslint/no-explicit-any
const S = (page: Page) => page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state);
async function tapSel(page: Page, cdp: unknown, sel: string) {
  await page.waitForSelector(sel, { timeout: 15_000 });
  await page.evaluate((q) => (document.querySelector(q) as HTMLElement | null)?.scrollIntoView({ block: 'center' }), sel);
  await page.waitForTimeout(150);
  await tap(cdp as never, await centerOf(page, sel), 80);
  await page.waitForTimeout(300);
}
const cellOf = async (page: Page, id: string) =>
  (await S(page)).inventory.findIndex((r: { id: string }) => r.id === id);

test('I9: plant → fertilize → harvest → graded vegetables → eat', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch(VP);
  const ok = await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    // nobody to talk to or fight next to the plot, so Action means "harvest"
    const p = st.player.position;
    for (const n of st.npcs) if (Math.hypot(n.x - p.x, n.z - p.z) < 12) n.x += 40;
    st.familyMode = true;
    st.skills.hero.farmer = 5;
    st.labor.points = 100;
    st.inventory.push({ id: 'seed_fiber', qty: 1 }, { id: 'charcoal', qty: 2 });
    return tf.command({ type: 'plantFarm' });
  });
  expect(ok).not.toBe(false);
  expect((await S(page)).farms.length).toBeGreaterThan(0);
  await tapSel(page, cdp, '[data-act="bag"]');
  await tapSel(page, cdp, `[data-inv="${await cellOf(page, 'charcoal')}"]`);
  await tapSel(page, cdp, '[data-items-card] [data-items-fert]');
  await page.waitForFunction(() => (window as unknown as { __tf: TF }).__tf.state.farms.some((f: { fert?: number }) => f.fert === 1));
  expect(await page.evaluate(() => document.body.innerText)).toMatch(/fertilized/);
  await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.command({ type: 'openPanel', panel: null }));
  // let it ripen (shortened grow time; the plot grows in the real tick)
  await page.evaluate(() => {
    for (const f of (window as unknown as { __tf: TF }).__tf.state.farms) f.growT = Math.min(f.growT, 0.5);
  });
  await page.waitForFunction(() => (window as unknown as { __tf: TF }).__tf.state.farms.some((f: { ready: boolean }) => f.ready), null, { timeout: 15_000 });
  const fiber0 = (await S(page)).inventory.filter((r: { id: string; g?: number }) => r.id === 'fiber' && r.g === undefined).reduce((a: number, r: { qty: number }) => a + r.qty, 0);
  await tapSel(page, cdp, '[data-btn="action"]');
  await page.waitForFunction(() => (window as unknown as { __tf: TF }).__tf.state.inventory.some((r: { id: string }) => r.id === 'vegetables'), null, { timeout: 10_000 });
  const st = await S(page);
  const v = st.inventory.find((r: { id: string }) => r.id === 'vegetables');
  expect(v.qty).toBe(2);
  expect(v.g === 1 || v.g === 2 || v.g === 0).toBe(true);
  expect(st.inventory.filter((r: { id: string; g?: number }) => r.id === 'fiber' && r.g === undefined).reduce((a: number, r: { qty: number }) => a + r.qty, 0)).toBe(fiber0 + 4);
  expect(await page.evaluate(() => document.body.innerText)).toMatch(/Harvest: 2 (good |excellent )?vegetables/);
  // the bag card shows the grade and what eating gives
  await tapSel(page, cdp, '[data-act="bag"]');
  await tapSel(page, cdp, `[data-inv="${await cellOf(page, 'vegetables')}"]`);
  const names = ['Standard', 'Good', 'Excellent'];
  await expect(page.locator('[data-items-card][data-crop]')).toContainText(names[v.g]!);
  await expect(page.locator('[data-items-card][data-crop]')).toContainText('hunger');
  await page.evaluate(() => document.querySelector('[data-items-card]')?.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(250);
  await page.screenshot({ path: 'docs/shots/items-i9-crop-en-956x440.png' });
  await page.evaluate(() => ((window as unknown as { __tf: TF }).__tf.state.vitals.hunger = 20));
  await tapSel(page, cdp, '[data-items-card] [data-items-eat]');
  await page.waitForFunction(() => (window as unknown as { __tf: TF }).__tf.state.vitals.hunger > 40);
  expect((await S(page)).inventory.find((r: { id: string }) => r.id === 'vegetables').qty).toBe(1);
  // RU card
  await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.command({ type: 'openPanel', panel: null }));
  await tapSel(page, cdp, '[data-act="lang"]');
  await tapSel(page, cdp, '[data-act="bag"]');
  await tapSel(page, cdp, `[data-inv="${await cellOf(page, 'vegetables')}"]`);
  await expect(page.locator('[data-items-card][data-crop]')).toContainText(['Обычные', 'Хорошие', 'Отличные'][v.g]!);
  await page.evaluate(() => document.querySelector('[data-items-card]')?.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(250);
  await page.screenshot({ path: 'docs/shots/items-i9-crop-ru-956x440.png' });
  await browser.close();
});
