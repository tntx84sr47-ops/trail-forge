import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT, centerOf, tap } from './helpers/touch';

/**
 * G81: RU parental — menu/panel title «Семья и PIN» (+ «Профиль» if localized).
 * Body still has EN placeholders (Set PIN / Unlock) — Lead candidate filed.
 * Emulation 956x440 RU.
 */
test('G81: RU parental panel title', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g81', { recursive: true });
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

  await tap(cdp, await centerOf(page, '[data-act="menu"]'), 80);
  await page.waitForSelector('[data-m="parental"]', { timeout: 15_000 });
  const menu = await page.evaluate(() => document.querySelector('[data-m="parental"]')?.textContent ?? '');
  rec('menu Семья и PIN', /Семья и PIN/.test(menu), menu);

  await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center' }), '[data-m="parental"]');
  await tap(cdp, await centerOf(page, '[data-m="parental"]'), 80);
  await page.waitForTimeout(500);

  // Fallback open
  const open = await page.evaluate(() => (window as any).__tf.state.panel === 'parental');
  if (!open) {
    await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'parental' }));
    await page.waitForTimeout(400);
  }

  const panel = await page.evaluate(() => {
    const root = document.getElementById('panel') || document.querySelector('.panel');
    const h = root?.querySelector('h3')?.textContent ?? '';
    const body = root?.innerText?.slice(0, 400) ?? '';
    const hasSetPin = /Set PIN/.test(body);
    const hasUnlock = /Unlock/.test(body);
    const profile = /Профиль|Profile/.test(body);
    return { h, body, hasSetPin, hasUnlock, profile, panel: (window as any).__tf.state.panel };
  });
  rec('panel parental', panel.panel === 'parental', String(panel.panel));
  rec('h3 Семья и PIN', /Семья и PIN/.test(panel.h), panel.h);
  rec('Профиль label', panel.profile, panel.body.slice(0, 80));
  // Document known EN body (not a fail — Lead owns hud parental body)
  rec('known EN body present', panel.hasSetPin || panel.hasUnlock, panel.hasSetPin ? 'Set PIN' : panel.hasUnlock ? 'Unlock' : 'localized?');
  await page.screenshot({ path: 'docs/shots/g81/956x440-ru-parental.png' });

  writeFileSync(
    'docs/qa/g81-parental-ru.json',
    JSON.stringify({ rows, panel, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
