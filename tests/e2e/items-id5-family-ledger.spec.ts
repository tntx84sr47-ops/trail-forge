import { test, expect, type Page } from '@playwright/test';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * ITEMS I-D5 at 956x440 (SwiftShader: layout only, no phone claim): «My storage» → «👪 Family» with a real tap shows the
 * ledger table (in hand / boxes / held / total / bag / waiting / on sale / saddlebag / jobs) fitting the sheet without
 * horizontal scroll; tapping again returns to the storage list. Kid mode hides the tab. EN + RU shots.
 */
const VP = { width: 956, height: 440 };
type TF = { state: any; game: { tick(dt: number): void; heightAt(x: number, z: number): number }; command(c: unknown): unknown }; // eslint-disable-line @typescript-eslint/no-explicit-any
async function tapSel(page: Page, cdp: unknown, sel: string) {
  await page.waitForSelector(sel, { state: 'visible', timeout: 15_000 });
  await tap(cdp as never, await centerOf(page, sel), 70);
  await page.waitForTimeout(300);
}
const openStorage = (page: Page) =>
  page.evaluate(() => {
    const b = document.createElement('button');
    b.dataset.itemsStorage = '1';
    document.body.appendChild(b);
    b.click();
    b.remove();
  });

test('I-D5: family ledger tab in My storage (956x440, EN + RU)', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch(VP);
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
    const tf = (window as unknown as { __tf: TF }).__tf;
    const s = tf.state;
    if (s.story) s.story.card = null;
    s.coins = 120;
    const other = s.villages[1];
    tf.command({ type: 'orderClaim', villageId: other.id, txId: 'warm' });
    const book = (s.market.book ??= { box: {} });
    ((book.box ??= {})[s.activeId] ??= {})[other.id] = { wood: 9, stone: 4 };
  });
  await openStorage(page);
  await tapSel(page, cdp, '#tf-storage [data-st="fam"]');
  await expect(page.locator('#tf-storage [data-st-fam] table.st-fam')).toBeVisible();
  await expect(page.locator('#tf-storage .st-fam tr.me')).toContainText('120');
  await expect(page.locator('#tf-storage .st-fam tr.me')).toContainText('13');
  const sc = await page.evaluate(() => { const el = document.querySelector('#tf-storage [data-st-fam]') as HTMLElement; return { sw: el.scrollWidth, cw: el.clientWidth }; });
  expect(sc.sw).toBeLessThanOrEqual(sc.cw + 1);
  await page.screenshot({ path: 'docs/shots/items-id5-family-en-956x440.png' });
  await tapSel(page, cdp, '#tf-storage [data-st="fam"]');
  await expect(page.locator('#tf-storage [data-st-fam]')).toHaveCount(0);
  await expect(page.locator('#tf-storage .st-v')).toHaveCount(1);
  await tapSel(page, cdp, '#tf-storage [data-st="fam"]');
  await tapSel(page, cdp, '#tf-storage [data-st="x"]');
  await page.locator('[data-act="lang"]').click({ force: true }).catch(() => undefined);
  await page.waitForTimeout(300);
  await openStorage(page);
  await expect(page.locator('#tf-storage [data-st-fam]')).toContainText('в руках');
  await page.screenshot({ path: 'docs/shots/items-id5-family-ru-956x440.png' });
  await tapSel(page, cdp, '#tf-storage [data-st="x"]');
  await page.evaluate(() => { (window as unknown as { __tf: TF }).__tf.state.childMode = true; });
  await openStorage(page);
  await page.waitForTimeout(300);
  await expect(page.locator('#tf-storage [data-st="fam"]')).toHaveCount(0);
  await expect(page.locator('#tf-storage [data-st-fam]')).toHaveCount(0);
  expect(errs).toEqual([]);
  await browser.close();
});
