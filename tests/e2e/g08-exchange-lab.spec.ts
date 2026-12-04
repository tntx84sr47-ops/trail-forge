/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect, type Page } from '@playwright/test';
import { chromium } from '@playwright/test';
import { APP, tap, centerOf } from './helpers/touch';

/**
 * G08: the exchange component lab (fixture data, labelled MOCK) at 956x440, RU and EN, real touches. Checks the states the
 * queue asks for: long names, zero depth, 1000+ qty, a price change under an open quote, stale prices, no trades yet.
 */
async function launch(viewport: { width: number; height: number }, q: string) {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto(`${APP}?exlab=1&${q}`, { waitUntil: 'domcontentloaded' });
  const cdp = await context.newCDPSession(page);
  return { browser, context, page, cdp };
}
async function open(q: string, vp = { width: 956, height: 440 }) {
  const l = await launch(vp, q);
  await l.page.waitForSelector('.ex .ex-go', { timeout: 60_000 });
  await l.page.waitForFunction(() => !!document.querySelector('.ex-prices') || !!document.querySelector('.ex-note'), null, { timeout: 15_000 });
  return l;
}
const tapSel = async (page: Page, cdp: any, sel: string) => {
  await page.waitForSelector(sel, { state: 'visible' });
  await page.evaluate((q) => (document.querySelector(q) as HTMLElement).scrollIntoView({ block: 'nearest', inline: 'nearest' }), sel);
  await tap(cdp, await centerOf(page, sel));
  await page.waitForTimeout(250);
};
const noOverflow = (page: Page) =>
  page.evaluate(() => {
    const bad: string[] = [];
    const ex = document.querySelector('.ex')!.getBoundingClientRect();
    for (const e of document.querySelectorAll('.ex button, .ex input')) {
      const r = e.getBoundingClientRect();
      const sc = (e as HTMLElement).closest('.ex-regions, .ex-body, .ex-items');
      if (sc) continue;
      if (r.right > ex.right + 1 || r.left < -1 || r.bottom > ex.bottom + 1) bad.push(e.textContent || e.id);
    }
    const h = document.querySelector('.ex-go') as HTMLElement;
    return { bad, goH: h.getBoundingClientRect().height, docW: document.documentElement.scrollWidth, w: innerWidth };
  });

test('G08: simple buy, 600-unit two-level quote, partial fill, server-confirmed result (EN)', async () => {
  test.setTimeout(120_000);
  const { browser, page, cdp } = await open('lang=en');
  expect(await page.textContent('.ex-badge')).toMatch(/MOCK/);
  await page.screenshot({ path: 'docs/shots/g08-simple-en-956x440.png' });
  // 600 wood: 480 x 4.30 + 120 x 4.35 = 2586.00 + 1% fee
  await page.fill('#exQty', '600');
  await tapSel(page, cdp, '.ex-go');
  await page.waitForSelector('.ex-card .ex-lv');
  const lv = await page.textContent('.ex-lv');
  expect(lv).toContain('480');
  expect(lv).toContain('4.30');
  expect(lv).toContain('120');
  expect(lv).toContain('4.35');
  expect(await page.textContent('.ex-card')).toContain('2');
  await page.screenshot({ path: 'docs/shots/g08-quote-en-956x440.png' });
  const lay = await noOverflow(page);
  expect(lay.bad, JSON.stringify(lay.bad)).toEqual([]);
  expect(lay.docW).toBeLessThanOrEqual(lay.w);
  expect(lay.goH).toBeGreaterThanOrEqual(44);
  await tapSel(page, cdp, '.ex-go');
  expect(await page.textContent('.ex-card')).toMatch(/Waiting|Order sent/);
  await page.waitForSelector('.ex-card.ok');
  expect(await page.textContent('.ex-card')).toMatch(/server confirmed/);
  await page.screenshot({ path: 'docs/shots/g08-result-en-956x440.png' });
  await browser.close();
});

test('G08: 1000+ qty, insufficient depth is explained, no optimistic fill', async () => {
  test.setTimeout(120_000);
  const { browser, page, cdp } = await open('lang=en');
  await page.fill('#exQty', '5000');
  await tapSel(page, cdp, '.ex-go');
  await page.waitForSelector('.ex-card .ex-warn');
  expect(await page.textContent('.ex-card')).toMatch(/Depth covers only/);
  expect(await page.textContent('.ex-card')).toContain('5\u202f000');
  await browser.close();
});

test('G08: price moves under an open quote -> re-quote required; stale prices block trading', async () => {
  test.setTimeout(120_000);
  const { browser, page, cdp } = await open('lang=en&ttl=60000');
  await tapSel(page, cdp, '.ex-go');
  await page.waitForSelector('.ex-card [data-ttl]');
  await page.evaluate(() => { const x = (window as any).__exlab; const s = x.view().state(); x.source.tickPrice(s.marketId, s.itemId); return x.view().refresh(); });
  await page.waitForFunction(() => /changed while you were deciding/.test(document.querySelector('.ex-card')?.textContent ?? ''), null, { timeout: 10_000 });
  expect(await page.textContent('.ex-go')).toMatch(/new quote/i);
  await browser.close();

  const b = await open('lang=en&scenario=stale');
  expect(await b.page.textContent('.ex-note')).toMatch(/stale/i);
  expect(await b.page.locator('.ex-go').isDisabled()).toBe(true);
  await b.page.screenshot({ path: 'docs/shots/g08-stale-en-956x440.png' });
  await b.browser.close();
});

test('G08: zero depth and one-sided book, RU long names, advanced tab', async () => {
  test.setTimeout(180_000);
  const z = await open('lang=ru&scenario=zero_depth');
  expect(await z.page.textContent('.ex-note')).toMatch(/нет заявок/i);
  await tapSel(z.page, z.cdp, '[data-tab="adv"]');
  expect(await z.page.textContent('.ex-pane')).toMatch(/Глубина нулевая/);
  expect(await z.page.textContent('.ex-grid')).toMatch(/истории цены нет/);
  await z.page.screenshot({ path: 'docs/shots/g08-zero-ru-956x440.png' });
  await z.browser.close();

  const o = await open('lang=ru&scenario=one_sided');
  expect(await o.page.textContent('.ex-note')).toMatch(/Нет заявок на покупку/);
  await o.browser.close();

  const { browser, page, cdp } = await open('lang=ru');
  await tapSel(page, cdp, '[data-item="resin"]');
  await page.waitForFunction(() => /Смола северного/.test(document.querySelector('.ex-h')?.textContent ?? ''));
  const lay = await noOverflow(page);
  expect(lay.bad, JSON.stringify(lay.bad)).toEqual([]);
  expect(lay.docW).toBeLessThanOrEqual(lay.w);
  await page.screenshot({ path: 'docs/shots/g08-longname-ru-956x440.png' });
  await tapSel(page, cdp, '[data-tab="adv"]');
  await page.waitForSelector('.ex-ladder');
  await page.screenshot({ path: 'docs/shots/g08-advanced-ru-956x440.png' });
  const adv = await noOverflow(page);
  expect(adv.docW).toBeLessThanOrEqual(adv.w);
  // region switch by touch
  await tapSel(page, cdp, '[data-region="coast"]');
  await page.waitForFunction(() => document.querySelector('[data-region="coast"]')?.getAttribute('aria-pressed') === 'true');
  expect(await page.evaluate(() => (window as any).__exlab.view().state().marketId)).toBe('coast');
  await browser.close();
});

test('G08: deep book with 1000+ levels renders at 844x390 and no trades yet message', async () => {
  test.setTimeout(120_000);
  const d = await open('lang=en&scenario=deep', { width: 844, height: 390 });
  await tapSel(d.page, d.cdp, '[data-tab="adv"]');
  await d.page.waitForSelector('.ex-ladder');
  expect(await d.page.textContent('.ex-ladder')).toMatch(/\d\u202f\d{3}/);
  const lay = await noOverflow(d.page);
  expect(lay.docW).toBeLessThanOrEqual(lay.w);
  await d.page.screenshot({ path: 'docs/shots/g08-deep-en-844x390.png' });
  await d.browser.close();
  const n = await open('lang=en&scenario=no_fills');
  await tapSel(n.page, n.cdp, '[data-tab="adv"]');
  expect(await n.page.textContent('.ex-grid')).toMatch(/No trades yet/);
  await n.browser.close();
});
