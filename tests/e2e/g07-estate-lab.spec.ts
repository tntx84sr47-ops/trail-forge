/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect, type Page } from '@playwright/test';
import { chromium } from '@playwright/test';
import { APP, tap, centerOf } from './helpers/touch';

/**
 * G07: estate dashboard lab (30 fixture properties, labelled MOCK) at 956x440, real CDP touches, EN and RU, four viewers.
 * Checks search, filters, rights per role, access change confirmed by the source, lost reply and retry, and render cost at 1000.
 */
async function open(lang: 'en' | 'ru', viewer: string, extra = '') {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  page.setDefaultTimeout(10_000);
  await page.goto(`${APP}?eslab=1&lang=${lang}&viewer=${viewer}${extra}`, { waitUntil: 'domcontentloaded' });
  const cdp = await context.newCDPSession(page);
  await page.waitForSelector('.es .es-row', { timeout: 60_000 });
  return { browser, page, cdp };
}
const tapSel = async (page: Page, cdp: any, sel: string) => {
  await page.waitForSelector(sel, { state: 'visible' });
  await page.evaluate((q) => (document.querySelector(q) as HTMLElement).scrollIntoView({ block: 'nearest', inline: 'nearest' }), sel);
  await tap(cdp, await centerOf(page, sel));
  await page.waitForTimeout(250);
};
const row = (id: string) => `.es-row[data-id="${id}"]`;
const text = (page: Page, sel: string) => page.evaluate((q) => document.querySelector(q)?.textContent ?? '', sel);
const count = (page: Page) => page.locator('.es-row').count();
const layout = (page: Page) =>
  page.evaluate(() => {
    const bad: string[] = [];
    for (const e of document.querySelectorAll('.es button, .es select, .es input')) {
      const r = e.getBoundingClientRect();
      if (r.width === 0) continue;
      if (r.height < 43.5 || r.width < 43.5) bad.push(`${(e as HTMLElement).id || e.textContent} ${Math.round(r.width)}x${Math.round(r.height)}`);
    }
    const foot = document.querySelector('.es-foot')!.getBoundingClientRect();
    return { bad, docW: document.documentElement.scrollWidth, w: innerWidth, footBottom: foot.bottom, h: innerHeight };
  });
const calls = (page: Page) => page.evaluate(() => (window as any).__eslab.calls);
const raw = (page: Page, id: string) => page.evaluate((i) => (window as any).__eslab.source.raw().find((p: any) => p.id === i), id);

test('G07: viewer Anna (host): search, filters, route, access change, lost reply and retry (EN)', async () => {
  test.setTimeout(120_000);
  const { browser, page, cdp } = await open('en', 'A');
  expect(await text(page, '#esBadge')).toMatch(/MOCK/);
  expect(await count(page)).toBe(26);
  expect(await text(page, '#esFoot')).toMatch(/Showing 26 of 26/);
  expect(await page.locator(row('crate-boris')).count()).toBe(0);
  await page.screenshot({ path: 'docs/shots/g07-overview-en-956x440.png' });

  await tapSel(page, cdp, '#esQ');
  await page.keyboard.type('pier warehouse');
  await page.waitForTimeout(200);
  expect(await count(page)).toBe(1);
  expect(await text(page, '.es-row b')).toMatch(/Pier warehouse/);
  await page.fill('#esQ', 'boris');
  await page.waitForTimeout(150);
  expect(await count(page)).toBe(5);
  await page.screenshot({ path: 'docs/shots/g07-search-en-956x440.png' });
  await page.fill('#esQ', '');
  await page.waitForTimeout(150);

  await tapSel(page, cdp, '.es-chip[data-kind="storage"]');
  expect(await count(page)).toBe(5);
  await tapSel(page, cdp, '.es-chip[data-kind="all"]');
  await page.selectOption('#esScope', 'attention');
  await page.waitForTimeout(150);
  expect(await count(page)).toBe(6);
  await page.screenshot({ path: 'docs/shots/g07-attention-en-956x440.png' });

  await tapSel(page, cdp, row('forge'));
  expect(await text(page, '.es-detail')).toMatch(/Missing stone: 12 needed/);
  await tapSel(page, cdp, '[data-act="route"]');
  expect(await calls(page)).toEqual([{ act: 'route', id: 'forge' }]);
  expect(await text(page, '.es-note')).toMatch(/Route to "Forge" sent to the map/);
  await page.screenshot({ path: 'docs/shots/g07-detail-blocked-en-956x440.png' });
  await page.selectOption('#esScope', 'all');
  await page.waitForTimeout(150);

  // access change: choose, read what it means, apply, the source confirms
  await tapSel(page, cdp, row('crate-home'));
  await tapSel(page, cdp, '[data-access="public"]');
  expect(await text(page, '.es-apply')).toMatch(/Everyone/);
  expect((await raw(page, 'crate-home')).access).toBe('family');
  await page.screenshot({ path: 'docs/shots/g07-access-preview-en-956x440.png' });
  await tapSel(page, cdp, '[data-act="apply"]');
  await page.waitForSelector('.es-note.ok');
  expect(await text(page, '.es-note')).toMatch(/Confirmed by the server: "Shared crate by the house" — Public/);
  expect((await raw(page, 'crate-home')).access).toBe('public');
  expect((await raw(page, 'crate-home')).revision).toBe(2);

  // lost reply, same request id on retry
  await page.evaluate(() => (window as any).__eslab.source.dropNext());
  await tapSel(page, cdp, row('wh-home'));
  await tapSel(page, cdp, '[data-access="personal"]');
  await tapSel(page, cdp, '[data-act="apply"]');
  await page.waitForSelector('.es-note.warn');
  expect(await text(page, '.es-note')).toMatch(/Connection lost/);
  await tapSel(page, cdp, '[data-act="apply"]');
  await page.waitForSelector('.es-note.ok');
  expect((await raw(page, 'wh-home')).access).toBe('personal');
  expect((await raw(page, 'wh-home')).revision).toBe(2);

  const lay = await layout(page);
  expect(lay.bad, JSON.stringify(lay)).toEqual([]);
  expect(lay.docW).toBeLessThanOrEqual(lay.w);
  expect(lay.footBottom).toBeLessThanOrEqual(lay.h + 1);
  await browser.close();
});

test('G07: child, guest and the village landmark see only what their role allows (EN)', async () => {
  test.setTimeout(120_000);
  const k = await open('en', 'C');
  expect(await count(k.page)).toBe(24);
  await tapSel(k.page, k.cdp, row('crate-home'));
  expect(await k.page.isDisabled('[data-access="public"]')).toBe(true);
  expect(await text(k.page, '.es-detail')).toMatch(/Only the owner can do this/);
  expect(await k.page.isDisabled('[data-act="open"]')).toBe(false);
  expect(await text(k.page, '.es-detail')).toMatch(/only put things in here/);
  await k.page.screenshot({ path: 'docs/shots/g07-child-en-956x440.png' });
  await tapSel(k.page, k.cdp, row('hall'));
  expect(await text(k.page, '.es-detail')).toMatch(/Village landmark: public, cannot be changed/);
  expect(await k.page.locator('.es-opt:not([disabled])').count()).toBe(0);
  await tapSel(k.page, k.cdp, row('loom'));
  expect(await k.page.isDisabled('[data-act="repair"]')).toBe(false);
  await tapSel(k.page, k.cdp, '[data-act="repair"]');
  expect(await calls(k.page)).toEqual([{ act: 'repair', id: 'loom' }]);
  expect((await layout(k.page)).bad).toEqual([]);
  await k.browser.close();

  const g = await open('en', 'G');
  expect(await count(g.page)).toBe(4);
  await tapSel(g.page, g.cdp, row('crate-field'));
  expect(await g.page.isDisabled('[data-act="open"]')).toBe(false);
  expect(await text(g.page, '.es-detail')).toMatch(/only put things in here/);
  expect(await g.page.locator('.es-opt:not([disabled])').count()).toBe(0);
  await g.page.screenshot({ path: 'docs/shots/g07-guest-en-956x440.png' });
  await g.page.fill('#esQ', 'boris');
  await g.page.waitForTimeout(150);
  expect(await count(g.page)).toBe(0);
  expect(await text(g.page, '.es-empty')).toMatch(/Nothing matches/);
  await g.browser.close();
});

test('G07: 1000 properties are paged and stay cheap to render (EN)', async () => {
  test.setTimeout(120_000);
  const { browser, page, cdp } = await open('en', 'A', '&n=1000');
  const st = await page.evaluate(() => (window as any).__eslab.view.state());
  expect(st.matched).toBeGreaterThan(800);
  expect(await count(page)).toBe(40);
  await tapSel(page, cdp, '[data-act="more"]');
  expect(await count(page)).toBe(80);
  const ms = await page.evaluate(() => (window as any).__eslab.view.state().renderMs);
  console.log(`G07 render of 80 rows out of ${st.matched}: ${ms} ms`);
  expect(ms).toBeLessThan(150);
  await page.fill('#esQ', 'pier warehouse');
  await page.waitForTimeout(200);
  const ms2 = await page.evaluate(() => (window as any).__eslab.view.state().renderMs);
  console.log(`G07 render after a search over 1000: ${ms2} ms`);
  expect(ms2).toBeLessThan(150);
  await page.screenshot({ path: 'docs/shots/g07-1000-en-956x440.png' });
  await browser.close();
});

test('G07: RU with long names, owner search and sort (956x440)', async () => {
  test.setTimeout(120_000);
  const { browser, page, cdp } = await open('ru', 'B');
  expect(await text(page, '#esBadge')).toMatch(/ТЕСТОВЫЕ ДАННЫЕ/);
  await page.fill('#esQ', 'жаклин');
  await page.waitForTimeout(150);
  expect(await count(page)).toBe(1);
  await page.fill('#esQ', 'анна');
  await page.waitForTimeout(150);
  expect(await count(page)).toBeGreaterThan(10);
  await page.fill('#esQ', 'столярная');
  await page.waitForTimeout(150);
  expect(await count(page)).toBe(1);
  await tapSel(page, cdp, row('carpenter'));
  expect(await text(page, '.es-detail')).toMatch(/Нет работников/);
  await page.screenshot({ path: 'docs/shots/g07-detail-ru-956x440.png' });
  await page.fill('#esQ', '');
  await page.selectOption('#esSort', 'status');
  await page.waitForTimeout(150);
  expect(await text(page, '.es-row b')).toMatch(/Кузница/);
  await page.screenshot({ path: 'docs/shots/g07-overview-ru-956x440.png' });
  const lay = await layout(page);
  expect(lay.bad, JSON.stringify(lay)).toEqual([]);
  expect(lay.docW).toBeLessThanOrEqual(lay.w);
  await browser.close();
});
