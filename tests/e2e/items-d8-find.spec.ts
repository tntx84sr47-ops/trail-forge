import { test, expect, type Page } from '@playwright/test';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * ITEMS I-D8 at 956x440 (SwiftShader: layout only, no phone claim): «My storage» → «👪 Family» shows a «🔎 find an item»
 * box; typing a name (RU or EN) lists who holds it and where; typing keeps focus; the list fits without horizontal scroll;
 * kid mode has no Family tab at all.
 */
const VP = { width: 956, height: 440 };
type TF = { state: any; command(c: unknown): unknown }; // eslint-disable-line @typescript-eslint/no-explicit-any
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

test('I-D8: find an item in My storage → Family (956x440)', async () => {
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
    s.inventory.push({ id: 'axe', qty: 1, uid: 'd8a', g: 3, dur: 70 });
    const other = s.villages[1];
    const book = (s.market.book ??= { box: {} });
    ((book.box ??= {})[s.activeId] ??= {})[other.id] = { wood: 9, stone: 4 };
  });
  await openStorage(page);
  await tapSel(page, cdp, '#tf-storage [data-st="fam"]');
  await expect(page.locator('#tf-storage [data-st-findbox]')).toBeVisible();
  await expect(page.locator('#tf-storage [data-find-hint]')).toBeVisible();
  const input = page.locator('#tf-storage [data-st-find]');
  await input.click();
  await input.pressSequentially('axe', { delay: 60 });
  await expect(page.locator('#tf-storage [data-find-item="axe"]')).toContainText('G3');
  await page.waitForTimeout(600); // a few renders later the box is still the focused one
  await expect(input).toBeFocused();
  await expect(input).toHaveValue('axe');
  await input.fill('stone');
  await expect(page.locator('#tf-storage [data-find-item="stone"] [data-find-hit="box"]')).toContainText('×4');
  const sc = await page.evaluate(() => { const el = document.querySelector('#tf-storage .tf-site-scroll') as HTMLElement; return { sw: el.scrollWidth, cw: el.clientWidth }; });
  expect(sc.sw).toBeLessThanOrEqual(sc.cw + 1);
  await page.screenshot({ path: 'docs/shots/items-d8-find-en-956x440.png' });
  await tapSel(page, cdp, '#tf-storage [data-find-item="stone"] [data-find-hit="box"]'); // a hit row opens that member's own list
  await expect(page.locator('#tf-storage [data-ms-who]')).toBeVisible();
  await tapSel(page, cdp, '#tf-storage [data-ms-who] [data-st="who"]'); // back to the family view
  await expect(page.locator('#tf-storage [data-st-findbox]')).toBeVisible();
  await input.fill('топор');
  await expect(page.locator('#tf-storage [data-find-item="axe"]')).toBeVisible();
  await input.fill('zzzz');
  await expect(page.locator('#tf-storage [data-find-none]')).toBeVisible();
  await tapSel(page, cdp, '#tf-storage [data-st="x"]');
  await page.evaluate(() => { (window as unknown as { __tf: TF }).__tf.state.childMode = true; });
  await openStorage(page);
  await page.waitForTimeout(300);
  await expect(page.locator('#tf-storage [data-st-findbox]')).toHaveCount(0);
  expect(errs).toEqual([]);
  await browser.close();
});
