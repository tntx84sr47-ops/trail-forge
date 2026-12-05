import { test, expect, type Page } from '@playwright/test';
import { launch, tap, centerOf } from './helpers/touch';

/**
 * ITEMS I7a at 956x440 with real CDP touches: next to a trader, bag → a Legendary axe → "Sell · N" → the confirm overlay
 * (price, grade, durability) → Sell → coins in, the axe gone, toast. Chromium/SwiftShader: browser correctness, not a phone.
 */
const VP = { width: 956, height: 440 };
type TF = { state: any; command: (c: unknown) => void }; // eslint-disable-line @typescript-eslint/no-explicit-any
const S = (page: Page) => page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state);
async function tapSel(page: Page, cdp: unknown, sel: string) {
  await page.waitForSelector(sel, { timeout: 15_000 });
  await page.evaluate((q) => (document.querySelector(q) as HTMLElement | null)?.scrollIntoView({ block: 'center' }), sel);
  await page.waitForTimeout(120);
  await tap(cdp as never, await centerOf(page, sel), 70);
  await page.waitForTimeout(250);
}

test('I7a: sell a graded axe to a trader through the item card', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch(VP);
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const st = (window as unknown as { __tf: TF }).__tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    const tr = st.npcs.find((n: { role: string }) => n.role === 'trader');
    st.player.position.x = tr.x + 1.5;
    st.player.position.z = tr.z;
    st.coins = 10;
    st.inventory.push({ id: 'axe', qty: 1, g: 4, dur: 175, uid: 'e2e_sell_axe' });
  });
  await page.waitForTimeout(300);
  await tapSel(page, cdp, '[data-act="bag"]');
  await page.waitForFunction(() => (window as unknown as { __tf: TF }).__tf.state.panel === 'inventory');
  const idx = (await S(page)).inventory.findIndex((r: { uid?: string }) => r.uid === 'e2e_sell_axe');
  await tapSel(page, cdp, `[data-inv="${idx}"]`);
  const btn = page.locator('[data-items-card] [data-items-sell]');
  await expect(btn).toBeVisible();
  const label = (await btn.textContent()) ?? '';
  const pay = Number(/(\d+)\s*$/.exec(label)?.[1]);
  expect(pay).toBeGreaterThan(5);
  await tapSel(page, cdp, '[data-items-card] [data-items-sell]');
  await expect(page.locator('[data-items-sellbox]')).toBeVisible();
  await page.screenshot({ path: 'docs/shots/items-i7-sell-confirm-956x440.png' });
  await tapSel(page, cdp, '[data-items-sell-ok]');
  await page.waitForFunction(() => !(window as unknown as { __tf: TF }).__tf.state.inventory.some((r: { uid?: string }) => r.uid === 'e2e_sell_axe'), null, { timeout: 10_000 });
  const st = await S(page);
  expect(st.coins).toBe(10 + pay);
  const text = await page.evaluate(() => document.body.innerText);
  expect(/Sold to the trader|Продано торговцу/.test(text)).toBe(true);
  await browser.close();
});
