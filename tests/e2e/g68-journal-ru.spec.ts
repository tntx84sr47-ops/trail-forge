import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT, centerOf, tap } from './helpers/touch';

/**
 * G68: RU journal tabs — «Дневник» / «Главы» / «Трофеи» + chapter «пройдено»/«закрыто».
 * Emulation 956x440 RU.
 */
test('G68: RU journal Diary/Chapters/Trophies copy', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g68', { recursive: true });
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
    st.quests.done = { ...(st.quests.done || {}), prologue: 1, ch3_shrine: 1 };
  });
  const cdp = await context.newCDPSession(page);
  await page.waitForTimeout(400);
  rec('locale RU', (await page.evaluate(() => document.documentElement.lang)) === 'ru');

  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'journal' }));
  await page.waitForSelector('#q1-tabs', { timeout: 15_000 });
  await page.waitForTimeout(400);

  const tabs = await page.evaluate(() => {
    const diary = document.querySelector('#q1-tabs [data-q1tab="diary"]')?.textContent ?? '';
    const ch = document.querySelector('#q1-tabs [data-q1tab="chapters"]')?.textContent ?? '';
    const tr = document.querySelector('#q1-tabs [data-q1tab="trophies"]')?.textContent ?? '';
    return { diary, ch, tr };
  });
  rec('Дневник', /Дневник/.test(tabs.diary), tabs.diary);
  rec('Квесты', /Квесты/.test(tabs.ch), tabs.ch);
  rec('Трофеи', /Трофеи/.test(tabs.tr), tabs.tr);

  await tap(cdp, await centerOf(page, '#q1-tabs [data-q1tab="chapters"]'), 80);
  await page.waitForTimeout(500);
  const chapters = await page.evaluate(() => {
    const list = document.getElementById('q1-chapters');
    const texts = [...(list?.querySelectorAll('.q1-ch') ?? [])].slice(0, 12).map((e) => e.textContent ?? '');
    const done = texts.some((t) => /пройдено/.test(t));
    const locked = /Впереди ещё/.test(list?.textContent ?? '');
    const chapterWord = texts.some((t) => /Глава|Пролог/.test(t));
    return { n: list?.querySelectorAll('.q1-ch').length ?? 0, done, locked, chapterWord, sample: texts[0] ?? '' };
  });
  rec('quests listed (open + done)', chapters.n >= 2, String(chapters.n));
  rec('Глава/Пролог', chapters.chapterWord, chapters.sample);
  rec('пройдено', chapters.done);
  rec('Впереди ещё (locked only counted)', chapters.locked);
  await page.screenshot({ path: 'docs/shots/g68/956x440-ru-journal-chapters.png' });

  await tap(cdp, await centerOf(page, '#q1-tabs [data-q1tab="trophies"]'), 80);
  await page.waitForTimeout(600);
  const trophiesTab = await page.evaluate(() => document.querySelector('#q1-tabs [data-q1tab="trophies"]')?.textContent ?? '');
  rec('Трофеи tab still RU', /Трофеи/.test(trophiesTab), trophiesTab);
  await page.screenshot({ path: 'docs/shots/g68/956x440-ru-journal-trophies.png' });

  writeFileSync(
    'docs/qa/g68-journal-ru.json',
    JSON.stringify({ rows, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
