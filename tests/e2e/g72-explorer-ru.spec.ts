import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT, centerOf, tap } from './helpers/touch';

/**
 * G72: RU Little Explorer — panel «Картинки, без слов»; pet «Погладить» / «Удержите выход».
 * Emulation 956x440 RU.
 */
test('G72: RU explorer panel and pet aria labels', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g72', { recursive: true });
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
  });
  const cdp = await context.newCDPSession(page);
  await page.waitForTimeout(400);
  rec('locale RU', (await page.evaluate(() => document.documentElement.lang)) === 'ru');

  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'minigames' }));
  await page.waitForSelector('#g6-explorer', { timeout: 15_000 });
  await page.waitForTimeout(400);

  const panel = await page.evaluate(() => {
    const row = document.getElementById('g6-explorer');
    const small = row?.querySelector('small')?.textContent ?? '';
    const labels = [...(row?.querySelectorAll('[data-g6x]') ?? [])].map((e) => e.getAttribute('aria-label') ?? '');
    return { small, labels };
  });
  rec('Картинки, без слов', /Картинки, без слов/.test(panel.small), panel.small);
  rec('Питомец aria', panel.labels.includes('Питомец'), panel.labels.join('|'));
  rec('Светлячки aria', panel.labels.includes('Светлячки'), panel.labels.join('|'));
  rec('Садик aria', panel.labels.includes('Садик'), panel.labels.join('|'));
  await page.screenshot({ path: 'docs/shots/g72/956x440-ru-minigames.png' });

  await tap(cdp, await centerOf(page, '#g6-explorer [data-g6x="pet"]'), 80);
  await page.waitForTimeout(600);

  const game = await page.evaluate(() => {
    const pet = document.querySelector('section button[aria-label="Погладить"]');
    const feed = document.querySelector('section button[aria-label="Покормить"]');
    const exit = document.querySelector('section button[aria-label="Удержите выход"]');
    return { pet: !!pet, feed: !!feed, exit: !!exit };
  });
  rec('Погладить', game.pet);
  rec('Покормить', game.feed);
  rec('Удержите выход', game.exit);
  await page.screenshot({ path: 'docs/shots/g72/956x440-ru-pet.png' });

  writeFileSync(
    'docs/qa/g72-explorer-ru.json',
    JSON.stringify({ rows, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
