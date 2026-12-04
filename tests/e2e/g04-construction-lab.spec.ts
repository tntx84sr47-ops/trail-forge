/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect, type Page, type BrowserContext } from '@playwright/test';
import { chromium } from '@playwright/test';
import { APP, tap, centerOf } from './helpers/touch';

/**
 * G04: staged construction planner lab (fixture authority in localStorage, labelled MOCK) at 956x440, real CDP touches.
 * Two pages of ONE browser context are two clients (actor A / actor B) on the same store: partial deposits, stage commit,
 * reload, cancel that refunds only allowed reserves and leaves the other client's reserve held until they take it back.
 */
type Client = { page: Page; cdp: any };
async function boot(context: BrowserContext, actor: 'A' | 'B', lang: 'en' | 'ru'): Promise<Client> {
  const page = await context.newPage();
  await page.goto(`${APP}?conlab=1&actor=${actor}&lang=${lang}`, { waitUntil: 'domcontentloaded' });
  const cdp = await context.newCDPSession(page);
  await page.waitForSelector('.cn .cn-stage', { timeout: 60_000 });
  return { page, cdp };
}
const tapSel = async ({ page, cdp }: Client, sel: string) => {
  await page.waitForSelector(sel, { state: 'visible' });
  await page.evaluate((q) => (document.querySelector(q) as HTMLElement).scrollIntoView({ block: 'nearest', inline: 'nearest' }), sel);
  await tap(cdp, await centerOf(page, sel));
  await page.waitForTimeout(300);
};
const row = (page: Page, item: string) =>
  page.evaluate((it) => [...document.querySelectorAll(`tr[data-item="${it}"] td`)].slice(1).map((td) => Number((td.textContent || '').replace(/[^0-9]/g, ''))), item);
const note = (page: Page) => page.evaluate(() => document.querySelector('.cn-note')?.textContent ?? '');
const logs = (page: Page) => page.evaluate(() => [...document.querySelectorAll('.cn-log li')].map((li) => li.textContent ?? ''));
const layout = (page: Page) =>
  page.evaluate(() => {
    const bad: string[] = [];
    const cn = document.querySelector('.cn')!.getBoundingClientRect();
    for (const e of document.querySelectorAll('.cn-foot button, .cn-head button')) {
      const r = e.getBoundingClientRect();
      if (r.right > cn.right + 1 || r.left < -1 || r.bottom > cn.bottom + 1 || r.height < 40) bad.push(`${e.textContent} ${Math.round(r.height)}`);
    }
    return { bad, docW: document.documentElement.scrollWidth, w: innerWidth, foot: document.querySelector('.cn-foot')!.getBoundingClientRect().bottom, h: innerHeight };
  });

test('G04: two clients deposit, stage commits, reload, cancel refunds only allowed reserves (EN)', async () => {
  test.setTimeout(120_000);
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  const A = await boot(context, 'A', 'en');
  await A.page.waitForSelector('#cnBadge');
  expect(await A.page.textContent('#cnBadge')).toMatch(/MOCK/);
  await A.page.evaluate(() => (window as any).__cnlab.source.reset());
  await A.page.reload();
  await A.page.waitForSelector('.cn .cn-stage');
  await A.page.screenshot({ path: 'docs/shots/g04-plan-en-956x440.png' });

  // foundation: 24 wood. A uses only the shared crate (20): partial, 4 wood stay missing.
  expect((await row(A.page, 'wood'))[0]).toBe(24);
  await tapSel(A, '[data-src="bag:A"]');
  await tapSel(A, '[data-src="wh:home"]');
  await A.page.waitForSelector('#cnPlan li');
  expect(await A.page.textContent('#cnPlan')).toContain('20');
  expect(await A.page.textContent('#cnPlan')).toMatch(/will still miss/i);
  await A.page.screenshot({ path: 'docs/shots/g04-preview-en-956x440.png' });
  await tapSel(A, '[data-act="deposit"]');
  await A.page.waitForFunction(() => /reserve/i.test(document.querySelector('.cn-note')?.textContent ?? ''));
  expect(await row(A.page, 'wood')).toEqual([24, 0, 20, 4]);

  // reload keeps it
  await A.page.reload();
  await A.page.waitForSelector('.cn .cn-stage');
  expect(await row(A.page, 'wood')).toEqual([24, 0, 20, 4]);

  // B sees A's reserve (storage event / poll) and finishes the stage from its own bag
  const B = await boot(context, 'B', 'en');
  expect(await row(B.page, 'wood')).toEqual([24, 0, 20, 4]);
  expect(await B.page.textContent('.cn-who')).toBe('Ben');
  await tapSel(B, '[data-act="deposit"]');
  await B.page.waitForFunction(() => /stage done/i.test(document.querySelector('.cn-note')?.textContent ?? ''));
  expect(await row(B.page, 'wood')).toEqual([31, 0, 0, 31]);
  await B.page.screenshot({ path: 'docs/shots/g04-commit-en-956x440.png' });

  // A catches up without a click: stage 2 active (31 wood), A has bag 30, B bag 10 left
  await A.page.waitForFunction(() => document.querySelector('tr[data-item="wood"] td:nth-child(2)')?.textContent?.trim() === '31', null, { timeout: 15_000 });
  await A.page.evaluate(() => (window as any).__cnlab.source.setStock('bag:A', 'wood', 12));
  await tapSel(A, '[data-act="refresh"]');
  await tapSel(A, '[data-act="auto"]');
  await tapSel(A, '[data-src="crate:shared"]');
  await tapSel(A, '[data-src="wh:home"]');
  await tapSel(A, '[data-act="deposit"]');
  await A.page.waitForFunction(() => /reserve/i.test(document.querySelector('.cn-note')?.textContent ?? ''));
  const aRow = await row(A.page, 'wood');
  expect(aRow[2]).toBeGreaterThan(0);
  await tapSel(B, '[data-act="refresh"]');
  await tapSel(B, '[data-act="deposit"]');
  await B.page.waitForFunction(() => /reserve/i.test(document.querySelector('.cn-note')?.textContent ?? ''));
  const bReserved = (await row(B.page, 'wood'))[2]! - aRow[2]!;
  expect(bReserved).toBeGreaterThan(0);

  // A (owner) cancels: own reserve returns, Ben's stays held
  await tapSel(A, '[data-act="refresh"]');
  await tapSel(A, '[data-act="cancel"]');
  await A.page.waitForSelector('[data-act="cancel-yes"]');
  await A.page.screenshot({ path: 'docs/shots/g04-cancel-confirm-en-956x440.png' });
  await tapSel(A, '[data-act="cancel-yes"]');
  await A.page.waitForFunction(() => /stays on the site/i.test(document.querySelector('.cn-note')?.textContent ?? ''));
  expect(await note(A.page)).toContain(String(bReserved));
  await A.page.screenshot({ path: 'docs/shots/g04-cancelled-en-956x440.png' });
  await tapSel(A, '[data-tab="log"]');
  const aLog = (await logs(A.page)).join('|');
  expect(aLog).toMatch(/returned/i);
  expect(aLog).toMatch(/no access/i);
  await A.page.screenshot({ path: 'docs/shots/g04-log-en-956x440.png' });

  // B takes their held reserve back; nothing stays on the site
  await tapSel(B, '[data-act="refresh"]');
  await B.page.waitForSelector('[data-act="cancel"]:not([disabled])');
  await tapSel(B, '[data-act="cancel"]');
  await tapSel(B, '[data-act="cancel-yes"]');
  await B.page.waitForFunction(() => /returned/i.test(document.querySelector('.cn-note')?.textContent ?? ''));
  expect(await B.page.evaluate(() => (window as any).__cnlab.source.sites().then((s: any[]) => s.find((x) => x.siteId === 's-house').reserves.length))).toBe(0);
  const lay = await layout(A.page);
  expect(lay.bad, JSON.stringify(lay)).toEqual([]);
  expect(lay.docW).toBeLessThanOrEqual(lay.w);
  expect(lay.foot).toBeLessThanOrEqual(lay.h + 1);
  await browser.close();
});

test('G04: visitor site, locked and far sources, RU layout, empty crate (956x440)', async () => {
  test.setTimeout(150_000);
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  const A = await boot(context, 'A', 'ru');
  await A.page.evaluate(() => (window as any).__cnlab.source.reset());
  await A.page.reload();
  await A.page.waitForSelector('.cn .cn-stage');
  expect(await A.page.textContent('#cnBadge')).toMatch(/ТЕСТОВЫЕ ДАННЫЕ/);
  await A.page.screenshot({ path: 'docs/shots/g04-plan-ru-956x440.png' });
  // far warehouse is shown but cannot be switched on
  const far = await A.page.evaluate(() => ({ dis: document.querySelector('[data-src="wh:far"]')?.getAttribute('aria-disabled'), on: document.querySelector('[data-src="wh:far"]')?.getAttribute('aria-pressed') }));
  expect(far).toEqual({ dis: 'true', on: 'false' });
  await tapSel(A, '[data-src="wh:far"]');
  expect(await A.page.getAttribute('[data-src="wh:far"]', 'aria-pressed')).toBe('false');
  // foreign land: visitor, no deposit controls
  await tapSel(A, '[data-site="s-foreign"]');
  await A.page.waitForSelector('.cn-note.warn');
  expect(await A.page.textContent('.cn-note.warn')).toContain('гость');
  expect(await A.page.locator('[data-src]').count()).toBe(0);
  expect(await A.page.isDisabled('[data-act="deposit"]')).toBe(true);
  expect(await A.page.isDisabled('[data-act="cancel"]')).toBe(true);
  await A.page.screenshot({ path: 'docs/shots/g04-visitor-ru-956x440.png' });
  // ben cannot use A's locked warehouse
  const B = await boot(context, 'B', 'ru');
  expect(await B.page.evaluate(() => (document.querySelector('[data-src="wh:home"]') as HTMLElement).getAttribute('aria-disabled'))).toBe('true');
  // empty crate leaves the plan with only the bag and an honest shortage
  await A.page.evaluate(() => (window as any).__cnlab.source.setStock('crate:shared', 'stone', 0));
  await tapSel(A, '[data-site="s-wh"]');
  await tapSel(A, '[data-src="wh:home"]');
  await tapSel(A, '[data-src="crate:shared"]');
  await A.page.waitForSelector('#cnPlan');
  expect(await A.page.textContent('#cnPlan')).toMatch(/Выберите источники|ничего не подойдёт/);
  expect(await A.page.isDisabled('[data-act="deposit"]')).toBe(true);
  await A.page.screenshot({ path: 'docs/shots/g04-empty-ru-956x440.png' });
  const lay = await layout(A.page);
  expect(lay.bad, JSON.stringify(lay)).toEqual([]);
  await browser.close();
});
