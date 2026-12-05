import { test, expect, type Page } from '@playwright/test';
import { launch, tap, centerOf } from './helpers/touch';

/**
 * ITEMS I9b at 956x440 with real CDP touches: menu → Exchange → Family tab → the Excellent vegetables row → Put →
 * the family store holds them as Excellent (grade kept, not plain) → Take back. EN, then the tab in RU.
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

test('I9b: Excellent vegetables go into the family store and come back with their grade', async () => {
  test.setTimeout(150_000);
  const { browser, page, cdp } = await launch(VP);
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const st = (window as unknown as { __tf: TF }).__tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    st.familyMode = true;
    st.inventory.push({ id: 'vegetables', qty: 4, g: 2 }, { id: 'vegetables', qty: 2 });
  });
  await tapSel(page, cdp, '[data-act="menu"]');
  await tapSel(page, cdp, '[data-m="exchange"]');
  await tapSel(page, cdp, '[data-xt="family"]');
  await tapSel(page, cdp, '[data-mq="1"]');
  await tapSel(page, cdp, '[data-fpg="vegetables|2"]');
  await page.waitForFunction(() => ((window as unknown as { __tf: TF }).__tf.state.market.family.graded ?? []).some((r: { g: number }) => r.g === 2));
  let st = await S(page);
  expect(st.market.family.graded).toEqual([{ id: 'vegetables', qty: 1, g: 2 }]);
  expect(st.market.family.items.vegetables ?? 0).toBe(0);
  await expect(page.locator('[data-ftg="vegetables|2"]')).toBeVisible();
  await expect(page.locator('.mk-sheet')).not.toContainText('The store is empty');
  await page.evaluate(() => document.querySelector('[data-ftg="vegetables|2"]')?.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(250);
  await page.screenshot({ path: 'docs/shots/items-i9b-family-en-956x440.png' });
  await tapSel(page, cdp, '[data-ftg="vegetables|2"]');
  await page.waitForFunction(() => !(window as unknown as { __tf: TF }).__tf.state.market.family.graded);
  st = await S(page);
  expect(st.inventory.filter((r: { id: string; g?: number }) => r.id === 'vegetables' && r.g === 2).reduce((a: number, r: { qty: number }) => a + r.qty, 0)).toBe(4);
  // RU: put one again and look at the row
  await tapSel(page, cdp, '[data-fpg="vegetables|2"]');
  await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.command({ type: 'openPanel', panel: null }));
  await tapSel(page, cdp, '[data-act="lang"]');
  await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.command({ type: 'openPanel', panel: 'exchange' }));
  await tapSel(page, cdp, '[data-xt="family"]');
  await expect(page.locator('.mk-sheet')).toContainText('Отличные');
  await page.evaluate(() => document.querySelector('[data-ftg="vegetables|2"]')?.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(250);
  await page.screenshot({ path: 'docs/shots/items-i9b-family-ru-956x440.png' });
  await browser.close();
});
