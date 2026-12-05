import { test, expect, type Page } from '@playwright/test';
import { resolve } from 'node:path';
import { launch, tap, centerOf } from './helpers/touch';

/**
 * ITEMS I9c at 956x440 with real CDP touches: an open exchange with a family member (injected: the local test API has no
 * second player) → the Excellent vegetables row has its own stepper → + → "You give" shows "Vegetables · Excellent ×1"
 * and the offer carries the grade. The swap at both confirms is covered by tests/items-i9c.test.ts. EN, then RU.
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

test('I9c: Excellent vegetables go into an exchange offer with their grade', async () => {
  test.setTimeout(150_000);
  const { browser, page, cdp } = await launch(VP);
  // a real member slice (every SLICE_KEYS field) so the world tick treats the partner like a joined member
  await page.evaluate(async (typesUrl) => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    st.inventory.push({ id: 'vegetables', qty: 3, g: 2 });
    const me = st.activeId;
    st.slices = st.slices ?? {};
    const { SLICE_KEYS } = await import(/* @vite-ignore */ typesUrl);
    const sl: Record<string, unknown> = {};
    for (const k of SLICE_KEYS) sl[k] = structuredClone(st[k]);
    sl.inventory = [];
    sl.coins = 0;
    sl.input = { moveX: 0, moveZ: 0, wantJump: false, walkDriven: false };
    st.slices.mom = sl;
    st.players.mom = { id: 'mom', profile: 'adult', char: 'hero', online: true, host: false };
    st.market.trades.X99 = { id: 'X99', a: me, b: 'mom', offer: { [me]: { coins: 0, items: {} }, mom: { coins: 0, items: {} } }, ok: { [me]: false, mom: false }, rev: 0, t: st.simTime };
    tf.command({ type: 'openPanel', panel: 'exchange' });
  }, `/@fs${resolve('shared/types.ts')}`);
  await tapSel(page, cdp, '[data-xg="vegetables|2"][data-d="1"]');
  await page.waitForFunction(() => (window as unknown as { __tf: TF }).__tf.state.market.trades.X99.offer[(window as unknown as { __tf: TF }).__tf.state.activeId].graded?.length === 1);
  const st = await S(page);
  expect(st.market.trades.X99.offer[st.activeId].graded).toEqual([{ id: 'vegetables', g: 2, qty: 1 }]);
  await expect(page.locator('[data-xgv="vegetables|2"]')).toContainText('Excellent');
  await page.screenshot({ path: 'docs/shots/items-i9c-exchange-en-956x440.png' });
  await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.command({ type: 'openPanel', panel: null }));
  await tapSel(page, cdp, '[data-act="lang"]');
  await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.command({ type: 'openPanel', panel: 'exchange' }));
  await expect(page.locator('[data-xgv="vegetables|2"]')).toContainText('Отличные');
  await page.screenshot({ path: 'docs/shots/items-i9c-exchange-ru-956x440.png' });
  await browser.close();
});
