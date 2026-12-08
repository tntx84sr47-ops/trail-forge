import { test, expect, type Page } from '@playwright/test';
import { centerOf, launch, tap } from './helpers/touch';

/* LEAD S-3b396b9: My storage → 👪 Family → tap a member row → that member's bag, coins and village boxes (read-only), ← back.
   956x440, real taps, EN. Emulated (SwiftShader), not a real iPhone. */
/* eslint-disable @typescript-eslint/no-explicit-any */
async function tapSel(page: Page, cdp: unknown, sel: string) {
  await page.waitForSelector(sel, { state: 'visible', timeout: 15_000 });
  await tap(cdp as never, await centerOf(page, sel), 70);
  await page.waitForTimeout(300);
}
test('LEAD member storage: a tap on the row shows where her things are, back returns @956x440', async () => {
  test.setTimeout(200_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 });
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  const villageName = await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
    const tf = (window as any).__tf;
    const s = tf.state;
    if (s.story) s.story.card = null;
    s.coins = 77;
    s.inventory = [{ id: 'axe', qty: 1 }, { id: 'wood', qty: 12 }];
    const other = s.villages[1];
    tf.command({ type: 'orderClaim', villageId: other.id, txId: 'warm' });
    const book = (s.market.book ??= { box: {} });
    ((book.box ??= {})[s.activeId] ??= {})[other.id] = { stone: 4 };
    return other.name?.en ?? other.id;
  });
  await page.evaluate(() => { const b = document.createElement('button'); b.dataset.itemsStorage = '1'; document.body.appendChild(b); b.click(); b.remove(); });
  await tapSel(page, cdp, '#tf-storage [data-st="fam"]');
  await tapSel(page, cdp, '#tf-storage .st-fam tr[data-st="who"]');
  const box = page.locator('#tf-storage [data-ms-who]');
  await expect(box).toBeVisible();
  await expect(box.locator('[data-ms="bag"]')).toContainText('×12');
  await expect(box.locator('[data-ms="coins"]')).toContainText('77');
  await expect(box.locator('[data-ms-v]')).toContainText('×4');
  await expect(box.locator('[data-ms-v]')).toContainText(String(villageName).slice(0, 4));
  await expect(box.locator('button')).toHaveCount(1); // look only: the back button, nothing that moves goods
  const sc = await page.evaluate(() => { const el = document.querySelector('#tf-storage [data-ms-who]') as HTMLElement; return { sw: el.scrollWidth, cw: el.clientWidth }; });
  expect(sc.sw).toBeLessThanOrEqual(sc.cw + 1);
  await page.screenshot({ path: 'docs/shots/lead-member-storage-956x440.png' });
  await tapSel(page, cdp, '#tf-storage [data-ms-who] [data-st="who"]');
  await expect(page.locator('#tf-storage table.st-fam')).toBeVisible();
  expect(errs).toEqual([]);
  await browser.close();
});
