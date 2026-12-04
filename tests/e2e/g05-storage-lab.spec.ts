/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect, type Page } from '@playwright/test';
import { chromium } from '@playwright/test';
import { APP, tap, centerOf } from './helpers/touch';

/**
 * G05: storage and cargo lab (fixture authority, labelled MOCK) at 956x440, real CDP touches, EN and RU: search and filters,
 * partial transfer into a crate whose stack is nearly full, a full destination, unique tool, thousands of units, a lost
 * reply followed by a retry, reload. Every step ends with a conservation check against the authority.
 */
async function open(lang: 'en' | 'ru') {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  page.setDefaultTimeout(10_000);
  await page.goto(`${APP}?stlab=1&lang=${lang}`, { waitUntil: 'domcontentloaded' });
  const cdp = await context.newCDPSession(page);
  await page.waitForSelector('.st .st-row', { timeout: 60_000 });
  await page.evaluate(() => (window as any).__stlab.source.reset());
  await page.reload();
  await page.waitForSelector('.st .st-row');
  return { browser, page, cdp };
}
const tapSel = async (page: Page, cdp: any, sel: string) => {
  await page.waitForSelector(sel, { state: 'visible' });
  await page.evaluate((q) => (document.querySelector(q) as HTMLElement).scrollIntoView({ block: 'nearest', inline: 'nearest' }), sel);
  await tap(cdp, await centerOf(page, sel));
  await page.waitForTimeout(300);
};
const row = (side: 'L' | 'R', key: string) => `.st-row[data-side="${side}"][data-key="${key}"]`;
const qtyIn = (page: Page, side: 'L' | 'R', key: string) =>
  page.evaluate(([s, k]) => Number((document.querySelector(`.st-row[data-side="${s}"][data-key="${k}"] .q`)?.textContent ?? '').replace(/[^0-9]/g, '')) || 0, [side, key]);
const totals = (page: Page) =>
  page.evaluate(async () => {
    const t: Record<string, number> = {};
    for (const p of await (window as any).__stlab.source.places()) for (const r of p.rows) {
      const k = r.uid ? `u:${r.uid}` : `${r.itemId}|${r.g ?? 0}`;
      t[k] = (t[k] ?? 0) + r.qty;
    }
    return t;
  });
const note = (page: Page) => page.evaluate(() => document.querySelector('.st-note')?.textContent ?? '');
const layout = (page: Page) =>
  page.evaluate(() => {
    const st = document.querySelector('.st')!.getBoundingClientRect();
    const bad: string[] = [];
    for (const e of document.querySelectorAll('.st-head button, .st-foot button, .st-tools button')) {
      const r = e.getBoundingClientRect();
      if (e.closest('.st-places, .st-cats')) continue;
      if (r.right > st.right + 1 || r.left < -1 || r.bottom > st.bottom + 1 || r.height < 40) bad.push(`${e.textContent} ${Math.round(r.height)}`);
    }
    return { bad, docW: document.documentElement.scrollWidth, w: innerWidth, foot: document.querySelector('.st-foot')!.getBoundingClientRect().bottom, h: innerHeight, footH: document.querySelector('.st-foot')!.getBoundingClientRect().height };
  });

test('G05: partial transfer, full destination, unique tool, thousands, lost reply and reload (EN)', async () => {
  test.setTimeout(180_000);
  const { browser, page, cdp } = await open('en');
  expect(await page.textContent('#stBadge')).toMatch(/MOCK/);
  const t0 = await totals(page);
  await page.screenshot({ path: 'docs/shots/g05-overview-en-956x440.png' });

  // wood: 40 in the bag, the crate already holds 980 of 999 -> only 19 fit
  await tapSel(page, cdp, row('L', 'wood|0'));
  await tapSel(page, cdp, '[data-set="all"]');
  expect(await page.inputValue('#stQty')).toBe('40');
  expect(await page.textContent('#stPrev')).toMatch(/Fits 19 of 40/);
  await page.screenshot({ path: 'docs/shots/g05-preview-partial-en-956x440.png' });
  await tapSel(page, cdp, '[data-act="move"]');
  await page.waitForFunction(() => /Did not fit/.test(document.querySelector('.st-note')?.textContent ?? ''));
  expect(await note(page)).toContain('stack limit');
  expect(await qtyIn(page, 'L', 'wood|0')).toBe(21);
  expect(await qtyIn(page, 'R', 'wood|0')).toBe(999);
  await page.screenshot({ path: 'docs/shots/g05-partial-result-en-956x440.png' });
  expect(await totals(page)).toEqual(t0);

  // meat takes the 12th (last) row of the crate; bread then has no row and the Move button stays off
  await tapSel(page, cdp, row('L', 'meat|0'));
  await tapSel(page, cdp, '[data-set="all"]');
  await tapSel(page, cdp, '[data-act="move"]');
  await page.waitForFunction(() => /Moved 8/.test(document.querySelector('.st-note')?.textContent ?? ''));
  await tapSel(page, cdp, row('L', 'bread|0'));
  expect(await page.textContent('#stPrev')).toMatch(/no free rows/);
  expect(await page.isDisabled('[data-act="move"]')).toBe(true);
  await page.screenshot({ path: 'docs/shots/g05-full-en-956x440.png' });
  expect(await totals(page)).toEqual(t0);

  // reload = reconnect: same state
  await page.reload();
  await page.waitForSelector('.st .st-row');
  expect(await qtyIn(page, 'L', 'wood|0')).toBe(21);
  expect(await qtyIn(page, 'R', 'meat|0')).toBe(8);

  // search + category + unique tool to the warehouse
  await page.fill('#stSearch', 'axe');
  await page.waitForTimeout(200);
  expect(await page.locator('.st-row[data-side="L"] .nm').allTextContents()).toEqual([expect.stringMatching(/Axe/), expect.stringMatching(/Pickaxe/)]);
  await tapSel(page, cdp, row('L', 'u:a7f3'));
  expect(await page.isDisabled('#stQty')).toBe(true);
  await page.screenshot({ path: 'docs/shots/g05-search-unique-en-956x440.png' });
  await page.fill('#stSearch', '');
  await page.waitForTimeout(150);
  await tapSel(page, cdp, '[data-place="wh:home"]');
  await tapSel(page, cdp, '[data-act="move"]');
  await page.waitForFunction(() => /Moved 1/.test(document.querySelector('.st-note')?.textContent ?? ''));
  expect(await page.locator(row('R', 'u:a7f3')).count()).toBe(1);
  expect(await page.locator(row('L', 'u:a7f3')).count()).toBe(0);
  const where = await page.evaluate(async () => (await (window as any).__stlab.source.places()).find((p: any) => p.id === 'wh:home').rows.find((r: any) => r.uid === 'a7f3'));
  expect(where).toMatchObject({ g: 2, dur: 0.82, uid: 'a7f3', by: 'Anna' });

  // thousands: 2,000 wood from the warehouse into the bag; mass goes over the soft cap but nothing is blocked
  await tapSel(page, cdp, row('R', 'wood|0'));
  await page.fill('#stQty', '2000');
  await page.waitForTimeout(150);
  expect(await page.textContent('#stPrev')).toMatch(/All of it fits: 2,000/);
  expect(await page.textContent('#stPrev')).toMatch(/overloaded/);
  await tapSel(page, cdp, '[data-act="move"]');
  await page.waitForFunction(() => /Moved 2,000/.test(document.querySelector('.st-note')?.textContent ?? ''));
  expect(await qtyIn(page, 'L', 'wood|0')).toBe(2021);
  expect(await page.textContent('#stL .st-m.over')).toMatch(/overloaded/);
  await page.screenshot({ path: 'docs/shots/g05-thousands-en-956x440.png' });
  expect(await totals(page)).toEqual(t0);

  // lost reply, then retry with the same request: applied exactly once
  const before = await qtyIn(page, 'R', 'stone|0');
  await tapSel(page, cdp, row('R', 'stone|0'));
  await page.fill('#stQty', '500');
  await page.evaluate(() => (window as any).__stlab.source.dropNext());
  await tapSel(page, cdp, '[data-act="move"]');
  await page.waitForFunction(() => /Connection lost/.test(document.querySelector('.st-note')?.textContent ?? ''));
  await page.screenshot({ path: 'docs/shots/g05-lost-reply-en-956x440.png' });
  expect(await totals(page)).toEqual(t0);
  expect(await page.inputValue('#stQty')).toBe('500');
  await tapSel(page, cdp, '[data-act="move"]');
  await page.waitForFunction(() => /Moved 500/.test(document.querySelector('.st-note')?.textContent ?? ''));
  expect(await qtyIn(page, 'R', 'stone|0')).toBe(before - 500);
  expect(await qtyIn(page, 'L', 'stone|0')).toBe(520);
  expect(await totals(page)).toEqual(t0);

  const lay = await layout(page);
  expect(lay.bad, JSON.stringify(lay)).toEqual([]);
  expect(lay.docW).toBeLessThanOrEqual(lay.w);
  expect(lay.foot).toBeLessThanOrEqual(lay.h + 1);
  await browser.close();
});

test('G05: RU layout, bulk move of the filtered category, drop box (956x440)', async () => {
  test.setTimeout(120_000);
  const { browser, page, cdp } = await open('ru');
  expect(await page.textContent('#stBadge')).toMatch(/ТЕСТОВЫЕ ДАННЫЕ/);
  await page.screenshot({ path: 'docs/shots/g05-overview-ru-956x440.png' });
  const t0 = await totals(page);
  // drop box: put allowed, take not
  await tapSel(page, cdp, '[data-place="drop:forest"]');
  await tapSel(page, cdp, '[data-cat="food"]');
  expect(await page.locator('.st-row[data-side="L"]').count()).toBe(2);
  await tapSel(page, cdp, '[data-bulk="L"]');
  await page.waitForFunction(() => /Перенесено 14/.test(document.querySelector('.st-note')?.textContent ?? ''));
  expect(await qtyIn(page, 'R', 'meat|0')).toBe(8);
  expect(await qtyIn(page, 'R', 'bread|0')).toBe(6);
  await tapSel(page, cdp, row('R', 'meat|0'));
  expect(await page.textContent('#stPrev')).toContain('Отсюда брать нельзя');
  expect(await page.isDisabled('[data-act="move"]')).toBe(true);
  await page.screenshot({ path: 'docs/shots/g05-dropbox-ru-956x440.png' });
  expect(await totals(page)).toEqual(t0);
  // tools filter in the bag: three unique tools, bulk moves all of them into the shared crate: 1 free row only
  await tapSel(page, cdp, '[data-place="crate:shared"]');
  await tapSel(page, cdp, '[data-cat="tools"]');
  expect(await page.locator('.st-row[data-side="L"]').count()).toBe(3);
  await tapSel(page, cdp, '[data-bulk="L"]');
  await page.waitForFunction(() => /осталось в источнике/.test(document.querySelector('.st-note')?.textContent ?? ''));
  expect(await page.locator('.st-note li').count()).toBe(2);
  expect(await page.textContent('.st-note')).toContain('нет свободных ячеек');
  expect(await page.locator('.st-row[data-side="L"]').count()).toBe(2);
  await page.screenshot({ path: 'docs/shots/g05-bulk-partial-ru-956x440.png' });
  expect(await totals(page)).toEqual(t0);
  const lay = await layout(page);
  expect(lay.bad, JSON.stringify(lay)).toEqual([]);
  await browser.close();
});
