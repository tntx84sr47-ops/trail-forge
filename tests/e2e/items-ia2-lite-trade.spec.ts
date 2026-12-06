import { test, expect, type Page } from '@playwright/test';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * ITEMS I-A2 at 956x440, real CDP taps on a touch-only phone (the emulation is LITE by default): the exchange chip opens the
 * simple Trade window — one Buy and one Sell price, big buttons, no depth. One tap buys into the bag, one tap sells; the sell
 * side says why when the bag is empty; "Full exchange" switches to the FULL sheet and "Simple" back (saved on the device).
 */
const VP = { width: 956, height: 440 };
type TF = { state: any; game: { tick(dt: number): void; heightAt(x: number, z: number): number }; command(c: unknown): unknown }; // eslint-disable-line @typescript-eslint/no-explicit-any
const bagQty = (page: Page, id: string) =>
  page.evaluate((i) => ((window as unknown as { __tf: TF }).__tf.state.inventory as { id: string; qty: number; uid?: string }[]).filter((r) => r.id === i && !r.uid).reduce((a, r) => a + r.qty, 0), id);
const coins = (page: Page) => page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.coins as number);

async function tapSel(page: Page, cdp: unknown, sel: string) {
  await page.waitForSelector(sel, { timeout: 15_000 });
  await page.evaluate((q) => (document.querySelector(q) as HTMLElement | null)?.scrollIntoView({ block: 'center' }), sel);
  await page.waitForTimeout(120);
  await tap(cdp as never, await centerOf(page, sel), 70);
  await page.waitForTimeout(350);
}

test('I-A2: LITE trade window (one price per side, one-tap buy / sell, Full ↔ Simple) and LITE craft list', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch(VP);
  await page.evaluate(() => {
    localStorage.setItem('tf.uiTier', 'lite'); // a real touch-only phone is LITE by default; automation is FULL unless asked
    document.getElementById('tutSkip')?.click();
    setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    if (st.story) st.story.card = null;
    for (let i = 0; i < 70; i++) tf.game.tick(1);
    const hubId: string = Object.keys(st.market?.book?.car ?? {})[0] ?? st.villages[0].id;
    const v = st.villages.find((x: { id: string }) => x.id === hubId);
    st.player.position.x = v.center.x;
    st.player.position.z = v.center.z;
    st.player.position.y = tf.game.heightAt(v.center.x, v.center.z) + 1;
    st.coins = 400;
    st.inventory = st.inventory.filter((r: { id: string }) => r.id !== 'stone');
  });
  await page.waitForSelector('#tf-book-chip', { state: 'visible', timeout: 30_000 });
  await tapSel(page, cdp, '#tf-book-chip');
  await tapSel(page, cdp, '[data-bk="item"][data-id="stone"]');
  await page.waitForTimeout(300);
  // LITE: no depth, two cards
  expect(await page.locator('#tf-book [data-lite]').count()).toBe(1);
  expect(await page.locator('#tf-book .tf-book-depth').count()).toBe(0);
  await expect(page.locator('#tf-book [data-lt-side="sell"] [data-why]')).toContainText(/No Stone in the bag|В сумке нет/);
  await page.screenshot({ path: 'docs/shots/items-ia2-lite-trade-956x440.png' });

  // one tap: buy ×10 stone into the bag
  const c0 = await coins(page);
  await tapSel(page, cdp, '[data-bk="lite"][data-op="qty"][data-n="10"]');
  await tapSel(page, cdp, '[data-bk="lite"][data-op="buy"]');
  expect(await bagQty(page, 'stone')).toBe(10);
  expect(await coins(page)).toBeLessThan(c0);
  // one tap: sell ×10 back
  const c1 = await coins(page);
  await tapSel(page, cdp, '[data-bk="lite"][data-op="sell"]');
  expect(await bagQty(page, 'stone')).toBeLessThan(10); // sells what the bids take now (the button says ×N)
  expect(await coins(page)).toBeGreaterThan(c1);
  await page.screenshot({ path: 'docs/shots/items-ia2-lite-trade-after-956x440.png' });

  // Full ↔ Simple (saved)
  await tapSel(page, cdp, '[data-bk="lite"][data-op="full"]');
  expect(await page.locator('#tf-book .tf-book-depth').count()).toBe(1);
  expect(await page.evaluate(() => localStorage.getItem('tf.uiTier'))).toBe('full');
  await tapSel(page, cdp, '[data-bk="lite"][data-op="simple"]');
  expect(await page.locator('#tf-book [data-lite]').count()).toBe(1);
  await tapSel(page, cdp, '[data-bk="x"]');

  // I-A2b LITE craft list: only "All" / "Can make" tabs, no locked recipes, no recipe map
  await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.command({ type: 'openPanel', panel: 'craft' }));
  await page.waitForSelector('.craft-sheet .cs-tab', { timeout: 15_000 });
  await page.waitForTimeout(400);
  const vis = (sel: string) => page.evaluate((q) => [...document.querySelectorAll(q)].filter((e) => (e as HTMLElement).offsetParent !== null).length, sel);
  expect(await vis('.craft-sheet .cs-tab')).toBe(2);
  expect(await vis('.craft-sheet .cs-tile.locked:not(.sel)')).toBe(0);
  expect(await vis('.craft-sheet .cs-map')).toBe(0);
  expect(await vis('.craft-sheet .cs-tile')).toBeGreaterThan(0);
  await page.screenshot({ path: 'docs/shots/items-ia2b-lite-craft-956x440.png' });
  // FULL keeps everything
  await page.evaluate(() => {
    localStorage.setItem('tf.uiTier', 'full');
    document.documentElement.classList.remove('tf-lite');
  });
  await page.waitForTimeout(300);
  expect(await vis('.craft-sheet .cs-tab')).toBeGreaterThan(2);
  await page.screenshot({ path: 'docs/shots/items-ia2b-full-craft-956x440.png' });
  await browser.close();
});
