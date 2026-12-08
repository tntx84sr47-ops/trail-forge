import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT } from './helpers/touch';

/**
 * G96: RU exchange shell — «Обмен» / Игроки·Семейный склад / hint / none.
 * Emulation 956x440 RU (distance chip covered by G59).
 */
test('G96: RU exchange shell copy', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g96', { recursive: true });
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

  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'exchange' }));
  await page.waitForTimeout(500);
  const ex = await page.evaluate(() => {
    const root = document.getElementById('panel') || document.querySelector('.panel');
    const h = root?.querySelector('h3')?.textContent ?? '';
    const tabs = [...(root?.querySelectorAll('[data-xt]') ?? [])].map((e) => e.textContent ?? '');
    const notes = [...(root?.querySelectorAll('.mk-note') ?? [])].map((e) => e.textContent ?? '');
    return { h, tabs, notes, panel: (window as any).__tf.state.panel, text: (root?.innerText ?? '').slice(0, 400) };
  });
  rec('panel exchange', ex.panel === 'exchange');
  rec('Обмен', /Обмен/.test(ex.h), ex.h);
  // S-fef2336: solo (not family mode) with nobody near shows «Рядом нет игроков» and no tabs (the Family tab only said «family mode only»)
  rec('tabs RU', (ex.tabs.some((t) => /Игроки/.test(t)) && ex.tabs.some((t) => /Семейный склад/.test(t))) || (ex.tabs.length === 0 && /Рядом нет игроков/.test(ex.text)), ex.tabs.join('|') || ex.text.slice(0, 80));
  rec('hint or none RU', ex.notes.some((t) => /подтверждают|Подойдите|обменяться/.test(t)), ex.notes.join('|'));
  await page.screenshot({ path: 'docs/shots/g96/956x440-ru-exchange.png' });

  // Family tab
  if (!ex.tabs.length) {
    // S-fef2336: the Family tab exists in family mode — switch it on and reopen the window
    await page.evaluate(() => {
      const tf = (window as any).__tf;
      tf.state.familyMode = true;
      tf.command({ type: 'openPanel', panel: null });
      tf.command({ type: 'openPanel', panel: 'exchange' });
    });
    await page.waitForTimeout(400);
  }
  await page.locator('[data-xt="family"]').first().click();
  await page.waitForTimeout(400);
  const fam = await page.evaluate(() => {
    const root = document.getElementById('panel') || document.querySelector('.panel');
    const notes = [...(root?.querySelectorAll('.mk-note') ?? [])].map((e) => e.textContent ?? '');
    const text = root?.innerText ?? '';
    return { notes, text: text.slice(0, 300) };
  });
  rec('family tab RU', /семейном режиме|Семейные монеты|Положить|Взять|Склад/.test(fam.text), fam.text.slice(0, 160));
  await page.screenshot({ path: 'docs/shots/g96/956x440-ru-exchange-family.png' });

  writeFileSync(
    'docs/qa/g96-exchange-shell-ru.json',
    JSON.stringify({ rows, ex, fam, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
