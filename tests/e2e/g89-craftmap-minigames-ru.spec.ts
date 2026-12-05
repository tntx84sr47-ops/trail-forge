import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT } from './helpers/touch';

/**
 * G89: RU craftmap + minigames — «Карта крафта» filters; «Маленькие игры» + O1 titles.
 * Emulation 956x440 RU.
 */
test('G89: RU craftmap and minigames copy', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g89', { recursive: true });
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
  await page.waitForTimeout(400);
  rec('locale RU', (await page.evaluate(() => document.documentElement.lang)) === 'ru');

  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'craftmap' }));
  await page.waitForTimeout(700);
  const cmap = await page.evaluate(() => {
    const root = document.getElementById('panel') || document.querySelector('.panel');
    const text = root?.innerText ?? '';
    const search = (root?.querySelector('#cmQ') as HTMLInputElement | null)?.placeholder ?? '';
    const center = root?.querySelector('#cmCenter')?.textContent ?? '';
    const opts = [...(root?.querySelectorAll('option') ?? [])].map((e) => e.textContent ?? '');
    return {
      panel: (window as any).__tf.state.panel,
      search,
      center,
      hasAllStations: opts.some((t) => /Все станки/.test(t)),
      hasHand: opts.some((t) => /Руками|руками|Без станка|В руках/.test(t) || /craftmap\.hand/.test(t) === false && /[А-Яа-я]/.test(t)),
      optsSample: opts.slice(0, 8),
      cyr: /[А-Яа-яЁё]/.test(text),
    };
  });
  // craftmap may not have h3 — assert filters
  rec('panel craftmap', cmap.panel === 'craftmap');
  rec('search placeholder', /Поиск/.test(cmap.search), cmap.search);
  rec('Центр', /Центр/.test(cmap.center), cmap.center);
  rec('Все станки', cmap.hasAllStations, cmap.optsSample.join('|'));
  rec('craftmap Cyrillic', cmap.cyr);
  await page.screenshot({ path: 'docs/shots/g89/956x440-ru-craftmap.png' });

  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'minigames' }));
  await page.waitForTimeout(600);
  const mini = await page.evaluate(() => {
    const root = document.getElementById('panel') || document.querySelector('.panel');
    const h = root?.querySelector('h3')?.textContent ?? '';
    const text = root?.innerText ?? '';
    const g6 = document.getElementById('g6-explorer')?.querySelector('small')?.textContent ?? '';
    return { h, text: text.slice(0, 300), g6, panel: (window as any).__tf.state.panel };
  });
  rec('panel minigames', mini.panel === 'minigames');
  rec('Маленькие игры or O1', /Маленькие игры|Светляч|Огород|Питомец|Солнышко|Картинки/.test(mini.h + mini.text + mini.g6), (mini.h || mini.g6 || mini.text).slice(0, 80));
  rec('Картинки без слов', /Картинки, без слов/.test(mini.g6) || /Картинки/.test(mini.text), mini.g6 || '(no g6 row)');
  await page.screenshot({ path: 'docs/shots/g89/956x440-ru-minigames.png' });

  writeFileSync(
    'docs/qa/g89-craftmap-minigames-ru.json',
    JSON.stringify({ rows, cmap, mini, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
