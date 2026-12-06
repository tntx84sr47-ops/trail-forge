import { test, expect, type Page } from '@playwright/test';
import { launch, tap, centerOf } from './helpers/touch';

/**
 * ITEMS IQ3 stages 1–2 at 956x440 (graded tack: the exact row goes on and comes back), real CDP taps: bag → pack saddle → "Put on the horse" → the horse wears it (listed with
 * "Take off"), and the saddlebag now takes 50 kg (the plain limit is 40). Then the blanket goes on too.
 */
const VP = { width: 956, height: 440 };
type TF = { state: any; command: (c: unknown) => unknown }; // eslint-disable-line @typescript-eslint/no-explicit-any
const S = (page: Page) => page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state);

async function tapSel(page: Page, cdp: unknown, sel: string) {
  await page.waitForSelector(sel, { timeout: 15_000 });
  await page.evaluate((q) => (document.querySelector(q) as HTMLElement | null)?.scrollIntoView({ block: 'center' }), sel);
  await page.waitForTimeout(120);
  await tap(cdp as never, await centerOf(page, sel), 70);
  await page.waitForTimeout(250);
}
const shot = async (page: Page, path: string) => {
  await page.evaluate(() => document.querySelector('[data-items-tack]')?.scrollIntoView({ block: 'end' }));
  await page.waitForTimeout(300);
  await page.screenshot({ path });
};

test('IQ3 stage 1: put a pack saddle and a blanket on the horse from the bag', async () => {
  test.setTimeout(180_000);
  const { browser, page, cdp } = await launch(VP);
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
    const st = (window as unknown as { __tf: TF }).__tf.state;
    const p = st.player.position;
    const h = st.horses[0];
    h.tamed = true;
    h.x = p.x + 2; h.z = p.z + 1;
    st.inventory.push({ id: 'pack_saddle', qty: 1, g: 3, dur: 150, uid: 'e2eP' }, { id: 'horse_blanket', qty: 1, g: 1, dur: 40, uid: 'e2eB' }, { id: 'stone', qty: 50 });
  });
  await page.waitForTimeout(600);
  await tapSel(page, cdp, '[data-act="bag"]');
  await page.waitForFunction(() => (window as unknown as { __tf: TF }).__tf.state.panel === 'inventory');
  const idx = (await S(page)).inventory.findIndex((r: { uid?: string }) => r.uid === 'e2eP');
  await tapSel(page, cdp, `[data-inv="${idx}"]`);
  await expect(page.locator('[data-items-tackon^="pack_saddle"]')).toBeEnabled();
  await shot(page, 'docs/shots/items-iq3s2-tack-before-956x440.png');
  await tapSel(page, cdp, '[data-items-tackon^="pack_saddle"]');
  await page.waitForFunction(() => (window as unknown as { __tf: TF }).__tf.state.horses[0].tack?.pack?.uid === 'e2eP', null, { timeout: 10_000 });
  // the blanket too
  const st1 = await S(page);
  const bi = st1.inventory.findIndex((r: { uid?: string }) => r.uid === 'e2eB');
  await page.waitForTimeout(400);
  // the blanket slides into the saddle's cell, which stays selected; tap it only if its card is not already shown
  if (!(await page.locator('[data-items-tackon^="horse_blanket"]').count())) await tapSel(page, cdp, `[data-inv="${bi}"]`);
  await tapSel(page, cdp, '[data-items-tackon^="horse_blanket"]');
  await page.waitForFunction(() => (window as unknown as { __tf: TF }).__tf.state.horses[0].tack?.blanket?.uid === 'e2eB', null, { timeout: 10_000 });
  await expect(page.locator('[data-items-tackoff="pack"]')).toBeVisible();
  await expect(page.locator('[data-items-tackoff="blanket"]')).toBeVisible();
  const kg = await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    tf.command({ type: 'horseBagPut', item: 'stone', qty: 50 });
    return tf.state.horses[0].bagWeight;
  });
  expect(kg).toBeCloseTo(50, 5); // 50 kg: only with the pack saddle (plain limit 40)
  await page.waitForTimeout(3500); // toasts fade
  await expect(page.locator('[data-items-tack] .it-grade, [data-items-tack] [class*="grade"]').first()).toBeVisible();
  await shot(page, 'docs/shots/items-iq3s2-tack-after-956x440.png');
  // take the blanket off: the same row (uid, grade, condition) comes back to the bag
  await tapSel(page, cdp, '[data-items-tackoff="blanket"]');
  const back = await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.inventory.find((r: { uid?: string }) => r.uid === 'e2eB'));
  expect(back).toMatchObject({ g: 1, dur: 40 });
  await browser.close();
});
