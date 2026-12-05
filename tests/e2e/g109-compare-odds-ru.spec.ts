import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT, centerOf, tap } from './helpers/touch';

/**
 * G109: RU compare + odds overlays — «Сравнить» / «Шансы и уровень» body copy.
 * Emulation 956x440 RU.
 */
test('G109: RU compare and odds overlays', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g109', { recursive: true });
  mkdirSync('docs/qa', { recursive: true });
  const rows: { check: string; status: string; note?: string }[] = [];
  const rec = (check: string, ok: boolean, note?: string) => {
    rows.push({ check, status: ok ? 'PASS' : 'FAIL', note });
    console.log(`${ok ? 'PASS' : 'FAIL'} ${check}${note ? ' :: ' + note : ''}`);
  };

  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  await context.addInitScript(() => {
    try {
      localStorage.setItem('tf.locale', 'ru');
    } catch {
      /* ignore */
    }
  });
  const page = await context.newPage();
  await page.goto(APP + '?gpu=1', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 90_000 });
  await page.waitForTimeout(1200);
  await page.evaluate(() => {
    const gate = document.getElementById('rotateGate');
    if (gate) (gate as HTMLElement).hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    const tf = (window as any).__tf;
    tf.command({ type: 'setQuality', q: 'low' });
    tf.goCamp();
    document.getElementById('tutSkip')?.click();
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    st.inventory = [
      { id: 'axe', qty: 1, uid: 'u-axe-g109a', g: 3, dur: 70, by: 'bob' },
      { id: 'axe', qty: 1, uid: 'u-axe-g109b', g: 1, dur: 40, by: 'ann' },
      { id: 'wood', qty: 10 },
    ];
    // Put second axe "in hand" path via equipment if needed — compareWith looks for another instance
  });
  await page.waitForTimeout(400);
  const cdp = await context.newCDPSession(page);
  rec('locale RU', (await page.evaluate(() => document.documentElement.lang)) === 'ru');

  // --- Compare ---
  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'inventory' }));
  await page.waitForTimeout(500);
  await page.evaluate(() => document.querySelector('[data-inv="0"]')?.scrollIntoView({ block: 'center' }));
  await tap(cdp, await centerOf(page, '[data-inv="0"]'), 70);
  await page.waitForTimeout(500);

  const cmpBtn = await page.evaluate(() => document.querySelector('[data-items-compare]')?.textContent?.trim() ?? '');
  rec('card Сравнить', /Сравнить/.test(cmpBtn), cmpBtn);
  if (cmpBtn) {
    await page.evaluate(() => document.querySelector('[data-items-compare]')?.scrollIntoView({ block: 'center' }));
    await tap(cdp, await centerOf(page, '[data-items-compare]'), 70);
    await page.waitForTimeout(700);
  }
  const cmp = await page.evaluate(() => {
    const root = document.querySelector('#itemsOv:not([hidden])');
    const h = root?.querySelector('.io-head h3')?.textContent ?? '';
    const body = (root?.querySelector('.io-body') as HTMLElement | null)?.innerText ?? '';
    return { open: !!root, h, body };
  });
  rec('compare title Сравнить', cmp.open && /Сравнить/.test(cmp.h), cmp.h);
  const cmpOk =
    (/Качество/.test(cmp.body) && /эта|в деле|Бонус|Макс\. прочность|Мастерский|Хороший/.test(cmp.body)) ||
    /Не с чем сравнить/.test(cmp.body);
  rec('compare body RU', cmpOk, cmp.body.slice(0, 220));
  await page.screenshot({ path: 'docs/shots/g109/956x440-ru-compare.png' });

  if (cmp.open) {
    await tap(cdp, await centerOf(page, '#itemsOv [data-items-close]'), 70);
    await page.waitForTimeout(400);
  }

  // --- Odds / details ---
  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'inventory' }));
  await page.waitForTimeout(400);
  await page.evaluate(() => document.querySelector('[data-inv="0"]')?.scrollIntoView({ block: 'center' }));
  await tap(cdp, await centerOf(page, '[data-inv="0"]'), 70);
  await page.waitForTimeout(400);
  const oddsBtn = await page.evaluate(() => document.querySelector('[data-items-odds]')?.textContent?.trim() ?? '');
  rec('card Шансы и уровень', /Шансы и уровень/.test(oddsBtn), oddsBtn);
  if (oddsBtn) {
    await page.evaluate(() => document.querySelector('[data-items-odds]')?.scrollIntoView({ block: 'center' }));
    await tap(cdp, await centerOf(page, '[data-items-odds]'), 70);
    await page.waitForTimeout(700);
  }
  const odds = await page.evaluate(() => {
    const root = document.querySelector('#itemsOv:not([hidden])');
    const h = root?.querySelector('.io-head h3')?.textContent ?? '';
    const body = (root?.querySelector('.io-body') as HTMLElement | null)?.innerText ?? '';
    return { open: !!root, h, body };
  });
  rec('odds title Шансы и уровень', odds.open && /Шансы и уровень/.test(odds.h), odds.h);
  rec(
    'odds body RU',
    /Шансы крафта|лучшее возможное|Уровень|сбор|добыч/i.test(odds.body),
    odds.body.slice(0, 240),
  );
  await page.screenshot({ path: 'docs/shots/g109/956x440-ru-odds.png' });

  writeFileSync('docs/qa/g109-compare-odds-ru.json', JSON.stringify({ rows, cmp, odds }, null, 2));
  await browser.close();
  const failed = rows.filter((r) => r.status === 'FAIL');
  expect(failed, failed.map((f) => f.check).join(', ')).toHaveLength(0);
});
