/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect, type Page } from '@playwright/test';
import { chromium } from '@playwright/test';
import { APP, tap, centerOf } from './helpers/touch';

/**
 * G06: progression panel lab (fixture authority, labelled MOCK) at 956x440, real CDP touches, EN and RU, levels 5/30/150/1000.
 * Checks the numbers on screen against the real shared model, preview vs confirmed answer, planned paths, a lost reply and a retry.
 */
async function open(lang: 'en' | 'ru', level: number, extra = '') {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  page.setDefaultTimeout(10_000);
  await page.goto(`${APP}?prlab=1&lang=${lang}&level=${level}${extra}`, { waitUntil: 'domcontentloaded' });
  const cdp = await context.newCDPSession(page);
  await page.waitForSelector('.pr .pr-pip', { timeout: 60_000 });
  return { browser, page, cdp };
}
const tapSel = async (page: Page, cdp: any, sel: string) => {
  await page.waitForSelector(sel, { state: 'visible' });
  await page.evaluate((q) => (document.querySelector(q) as HTMLElement).scrollIntoView({ block: 'nearest', inline: 'nearest' }), sel);
  await tap(cdp, await centerOf(page, sel));
  await page.waitForTimeout(300);
};
const pip = (path: string, stage: number) => `.pr-pip[data-path="${path}"][data-stage="${stage}"]`;
const text = (page: Page, sel: string) => page.evaluate((q) => document.querySelector(q)?.textContent ?? '', sel);
const layout = (page: Page) =>
  page.evaluate(() => {
    const bad: string[] = [];
    for (const e of document.querySelectorAll('.pr button')) {
      const r = e.getBoundingClientRect();
      if (r.width === 0) continue;
      if (r.height < 43.5 || r.width < 43.5) bad.push(`${e.textContent} ${Math.round(r.width)}x${Math.round(r.height)}`);
    }
    const sum = document.querySelector('.pr-sum')!.getBoundingClientRect();
    const mid = document.querySelector('.pr-mid')!;
    return { bad, docW: document.documentElement.scrollWidth, w: innerWidth, sumBottom: sum.bottom, h: innerHeight, midOverflowX: mid.scrollWidth > mid.clientWidth + 1 };
  });
const read = (page: Page) => page.evaluate(() => (window as any).__prlab.source.read());

test('G06: level 5, preview then server-confirmed learn, lost reply and retry, planned path (EN)', async () => {
  test.setTimeout(120_000);
  const { browser, page, cdp } = await open('en', 5);
  expect(await text(page, '#prBadge')).toMatch(/MOCK/);
  expect(await text(page, '.pr-lv')).toContain('5');
  expect(await text(page, '.pr-pts')).toMatch(/3\s+free training points/);
  await page.screenshot({ path: 'docs/shots/g06-level5-en-956x440.png' });

  await tapSel(page, cdp, pip('tracker', 1));
  expect(await text(page, '.pr-prev')).toMatch(/Preview/);
  expect(await text(page, '.pr-rows')).toMatch(/0% → 10%/);
  await page.screenshot({ path: 'docs/shots/g06-preview-en-956x440.png' });
  expect((await read(page)).ranks.hero.tracker).toBe(0);
  await tapSel(page, cdp, '#prLearn');
  await page.waitForSelector('.pr-note.ok');
  expect(await text(page, '.pr-note')).toMatch(/Confirmed by the server: Tracker, rank 1/);
  expect((await read(page)).ranks.hero.tracker).toBe(1);
  expect(await text(page, '.pr-pts')).toMatch(/2\s+free training points/);
  expect(await text(page, '#prSum')).toMatch(/Tracker 1.*stamina drain −10%/);

  // lost reply: applied once on the source, the retry is a replay and spends nothing more
  await page.evaluate(() => (window as any).__prlab.source.dropNext());
  await tapSel(page, cdp, pip('farmer', 1));
  await tapSel(page, cdp, '#prLearn');
  await page.waitForSelector('.pr-note.warn');
  expect(await text(page, '.pr-note')).toMatch(/Connection lost/);
  await page.screenshot({ path: 'docs/shots/g06-lost-reply-en-956x440.png' });
  await tapSel(page, cdp, '#prLearn');
  await page.waitForSelector('.pr-note.ok');
  const s = await read(page);
  expect(s.ranks.hero.farmer).toBe(1);
  expect(await text(page, '.pr-pts')).toMatch(/1\s+free training point/);

  // planned path: nothing to learn
  await tapSel(page, cdp, pip('artisan', 1));
  expect(await text(page, '.pr-side')).toMatch(/only planned/);
  expect(await page.locator('#prLearn').count()).toBe(0);
  await page.screenshot({ path: 'docs/shots/g06-planned-en-956x440.png' });

  // the next rank before the previous one stays closed
  await tapSel(page, cdp, pip('builder', 4));
  expect(await page.isDisabled('#prLearn')).toBe(true);
  expect(await text(page, '.pr-req')).toMatch(/✗/);

  const lay = await layout(page);
  expect(lay.bad, JSON.stringify(lay)).toEqual([]);
  expect(lay.docW).toBeLessThanOrEqual(lay.w);
  expect(lay.sumBottom).toBeLessThanOrEqual(lay.h + 1);
  expect(lay.midOverflowX).toBe(false);
  await browser.close();
});

test('G06: levels 30, 150, 1000: exact XP numbers, covered family effect, advanced curve, all learned (EN)', async () => {
  test.setTimeout(120_000);
  const { browser, page, cdp } = await open('en', 30);
  await page.screenshot({ path: 'docs/shots/g06-level30-en-956x440.png' });
  // Jacqueline already holds trader 2: rank 1 and 2 for the viewer change nothing, rank 3 does
  await tapSel(page, cdp, pip('trader', 2));
  expect(await text(page, '.pr-rows')).toMatch(/no change: this rank is already held by Jacqueline/);
  await page.screenshot({ path: 'docs/shots/g06-covered-en-956x440.png' });
  await tapSel(page, cdp, pip('trader', 3));
  expect((await text(page, '.pr-rows')).includes('no change')).toBe(false);
  await browser.close();

  for (const [lv, need, unit] of [[150, '13,762', '0.46'], [1000, '516,537', '0.014']] as const) {
    const o = await open('en', lv);
    expect(await text(o.page, '#prXp')).toContain(`/ ${need} XP`);
    expect(await text(o.page, '.pr-next')).toContain(`+${unit} ❤️`);
    await o.page.screenshot({ path: `docs/shots/g06-level${lv}-en-956x440.png` });
    if (lv === 1000) {
      await tapSel(o.page, o.cdp, '#prAdv');
      expect(await text(o.page, '.pr-adv')).toMatch(/no level ceiling/);
      expect(await text(o.page, '.pr-adv')).toMatch(/not wired into combat/);
      await o.page.screenshot({ path: 'docs/shots/g06-advanced-en-956x440.png' });
      await tapSel(o.page, o.cdp, '#prAdv');
      await o.page.evaluate(() => (window as any).__prlab.source.setRanks('hero', { builder: 5, tracker: 5, trader: 5, farmer: 5 }));
      await tapSel(o.page, o.cdp, '[data-act="refresh"]');
      expect(await text(o.page, '.pr-pts')).toMatch(/All paths learned/);
      await o.page.screenshot({ path: 'docs/shots/g06-all-learned-en-956x440.png' });
      expect(await o.page.isDisabled('#prLearn')).toBe(true);
    }
    const lay = await layout(o.page);
    expect(lay.bad, JSON.stringify(lay)).toEqual([]);
    expect(lay.midOverflowX).toBe(false);
    await o.browser.close();
  }
});

test('G06: RU at levels 5, 30 and 1000 (956x440)', async () => {
  test.setTimeout(120_000);
  for (const lv of [5, 30, 1000]) {
    const { browser, page, cdp } = await open('ru', lv);
    expect(await text(page, '#prBadge')).toMatch(/ТЕСТОВЫЕ ДАННЫЕ/);
    await tapSel(page, cdp, pip('builder', 2));
    expect(await text(page, '.pr-side')).toMatch(/Строитель · Подмастерье/);
    if (lv === 30) {
      await tapSel(page, cdp, '#prLearn');
      await page.waitForSelector('.pr-note.ok');
      expect(await text(page, '.pr-note')).toMatch(/Подтверждено сервером: Строитель, ступень 2/);
    }
    await page.screenshot({ path: `docs/shots/g06-level${lv}-ru-956x440.png` });
    const lay = await layout(page);
    expect(lay.bad, JSON.stringify(lay)).toEqual([]);
    expect(lay.docW).toBeLessThanOrEqual(lay.w);
    expect(lay.sumBottom).toBeLessThanOrEqual(lay.h + 1);
    await browser.close();
  }
});
