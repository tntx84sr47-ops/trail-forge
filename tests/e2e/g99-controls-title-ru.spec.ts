import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT } from './helpers/touch';

/**
 * G99 / G118: RU controls — «Управление» + body (WORLD panel-i18n).
 * Emulation 956x440 RU.
 */
test('G99: RU controls panel title and body', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g99', { recursive: true });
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

  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'controls' }));
  await page.waitForTimeout(400);
  await page.waitForFunction(() => {
    const text = document.getElementById('panel')?.innerText ?? '';
    const h = document.getElementById('panel')?.querySelector('h3')?.textContent ?? '';
    return /Управление/.test(h) && /Чувствительность|Раскладка для левши|Сбросить/.test(text);
  }, null, { timeout: 15_000 }).catch(() => null);

  const ctrl = await page.evaluate(() => {
    const root = document.getElementById('panel') || document.querySelector('.panel');
    const h = root?.querySelector('h3')?.textContent ?? '';
    const i18n = root?.querySelector('h3')?.getAttribute('data-i18n') ?? '';
    const text = root?.innerText ?? '';
    const hasEnBody = /Look sense|Invert look|Button size|Opacity|Left-hand|Reset defaults/.test(text);
    const hasRuBody = /Чувствительность обзора|Раскладка для левши|Сбросить настройки|Видимость кнопок/.test(text);
    return { h, i18n, hasEnBody, hasRuBody, panel: (window as any).__tf.state.panel, text: text.slice(0, 500) };
  });
  rec('panel controls', ctrl.panel === 'controls');
  rec('data-i18n menu.controls', ctrl.i18n === 'menu.controls', ctrl.i18n);
  rec('title Управление', /Управление/.test(ctrl.h), ctrl.h);
  rec('body RU', ctrl.hasRuBody, ctrl.text.slice(0, 160));
  rec('no EN Look sense/Reset', !ctrl.hasEnBody, ctrl.hasEnBody ? 'EN left' : 'ok');
  await page.screenshot({ path: 'docs/shots/g99/956x440-ru-controls.png' });

  writeFileSync(
    'docs/qa/g99-controls-title-ru.json',
    JSON.stringify({ rows, ctrl, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
