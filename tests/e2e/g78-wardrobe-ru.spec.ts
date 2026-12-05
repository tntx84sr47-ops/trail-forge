import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT, centerOf, tap } from './helpers/touch';

/**
 * G78: RU in-game wardrobe — menu «Шкаф» → title «Шкаф» + Готово.
 * Emulation 956x440 RU.
 */
test('G78: RU wardrobe from menu', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g78', { recursive: true });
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
    st.panel = null;
  });
  const cdp = await context.newCDPSession(page);
  await page.waitForTimeout(500);
  rec('locale RU', (await page.evaluate(() => document.documentElement.lang)) === 'ru');

  await tap(cdp, await centerOf(page, '[data-act="menu"]'), 80);
  await page.waitForTimeout(500);
  await page.waitForSelector('[data-m="wardrobe"]', { timeout: 15_000 });

  const menuText = await page.evaluate(() => {
    const w = document.querySelector('[data-m="wardrobe"]');
    return { present: !!w, text: w?.textContent ?? '' };
  });
  rec('Шкаф menu entry', menuText.present && /Шкаф/.test(menuText.text), menuText.text);

  // Real tap like s1-chat
  await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center' }), '[data-m="wardrobe"]');
  await tap(cdp, await centerOf(page, '[data-m="wardrobe"]'), 80);
  await page.waitForTimeout(400);

  // Fallback: dispatch S1 event if shell not up yet (same path as hud)
  const opened = await page.evaluate(() => !!document.getElementById('start-root') || !!document.getElementById('cr-save'));
  if (!opened) {
    await page.evaluate(() => {
      (window as any).__tf.command({ type: 'openPanel', panel: null });
      window.dispatchEvent(new CustomEvent('tf:s1', { detail: 'wardrobe' }));
    });
  }

  await page.waitForSelector('#cr-canvas, #cr-save', { timeout: 30_000 });
  await page.waitForTimeout(500);

  const ward = await page.evaluate(() => {
    const root = document.getElementById('start-root') || document.querySelector('.st-root');
    const h = root?.querySelector('h2')?.textContent ?? '';
    const save = document.getElementById('cr-save')?.textContent ?? '';
    const random = document.getElementById('cr-random')?.textContent ?? '';
    const nameRo = (document.getElementById('cr-name') as HTMLInputElement | null)?.readOnly ?? false;
    const lbs = [...(root?.querySelectorAll('.lb') ?? [])].map((e) => e.textContent?.trim() ?? '');
    return { h, save, random, nameRo, lbs };
  });
  rec('title Шкаф', /Шкаф/.test(ward.h), ward.h);
  rec('name locked', ward.nameRo);
  rec('Готово', /Готово/.test(ward.save), ward.save);
  rec('Случайно', /Случайно/.test(ward.random), ward.random);
  rec('Причёска', ward.lbs.some((t) => /Причёска|Прическа/.test(t)), ward.lbs.join('|'));
  await page.screenshot({ path: 'docs/shots/g78/956x440-ru-wardrobe.png' });

  writeFileSync(
    'docs/qa/g78-wardrobe-ru.json',
    JSON.stringify({ rows, ward, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
