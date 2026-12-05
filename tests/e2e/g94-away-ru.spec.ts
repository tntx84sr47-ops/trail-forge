import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT } from './helpers/touch';

/**
 * G94: RU away summary — «Пока тебя не было» / when / «Отлично!».
 * Emulation 956x440 RU.
 */
test('G94: RU away panel copy', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g94', { recursive: true });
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
    // Seed a quiet away summary the HUD can render
    st.away = {
      awaySec: 7200,
      simSec: 3600,
      farmsReady: 0,
      farmsTotal: 2,
      laborGain: 0,
      built: 0,
      tiers: 0,
      caravans: 0,
      raids: 0,
      repelled: 0,
      wars: 0,
      popDelta: 0,
      stock: { food: 0, wood: 0, stone: 0, coins: 0 },
    };
  });
  await page.waitForTimeout(400);
  rec('locale RU', (await page.evaluate(() => document.documentElement.lang)) === 'ru');

  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'away' }));
  await page.waitForTimeout(500);
  const away = await page.evaluate(() => {
    const root = document.getElementById('panel') || document.querySelector('.panel');
    const h = root?.querySelector('h3')?.textContent ?? '';
    const when = root?.querySelector('.away-when')?.textContent ?? '';
    const list = root?.querySelector('.away-list')?.textContent ?? '';
    // frameGenericPanel strips data-x away-ok and puts ui.close («Закрыть») in .pn-foot
    const close = (root?.querySelector('.pn-foot [data-x]')?.textContent ?? '').trim();
    const cap = root?.querySelector('.away-cap')?.textContent ?? '';
    return { h, when, list, close, cap, panel: (window as any).__tf.state.panel, text: (root?.innerText ?? '').slice(0, 400) };
  });
  rec('panel away', away.panel === 'away');
  rec('Пока тебя не было', /Пока тебя не было/.test(away.h), away.h);
  rec('when RU', /Тебя не было/.test(away.when) && /[чмн]/.test(away.when), away.when);
  rec('quiet or rows RU', /спокойно|гряд|Жители|Караван|Склады|Отдохнул/.test(away.list + away.text), away.list.slice(0, 120));
  rec('Закрыть', /Закрыть/.test(away.close), away.close);
  rec('away cap RU', !away.cap || /Пока тебя нет|проигрываются/.test(away.cap), away.cap || '(none)');
  await page.screenshot({ path: 'docs/shots/g94/956x440-ru-away.png' });

  writeFileSync(
    'docs/qa/g94-away-ru.json',
    JSON.stringify({ rows, away, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
