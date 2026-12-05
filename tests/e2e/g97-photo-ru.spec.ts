import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT } from './helpers/touch';

/**
 * G97 / G118: RU photo — «Фоторежим» + «Снимок» / «Наклейки» (WORLD panel-i18n).
 * Emulation 956x440 RU.
 */
test('G97: RU photo panel title and body', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g97', { recursive: true });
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

  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'photo' }));
  await page.waitForFunction(() => {
    const root = document.getElementById('panel');
    const h = root?.querySelector('h3')?.textContent ?? '';
    return (window as any).__tf.state.panel === 'photo' && /Фоторежим/.test(h);
  }, null, { timeout: 30_000 });
  await page.waitForFunction(() => {
    const text = document.getElementById('panel')?.innerText ?? '';
    return /Снимок|Наклейки/.test(text) && !/\bSnap\b|\bStickers\b/.test(text);
  }, null, { timeout: 15_000 }).catch(() => null);
  await page.waitForTimeout(300);

  const photo = await page.evaluate(() => {
    const root = document.getElementById('panel') || document.querySelector('.panel');
    const h = root?.querySelector('h3')?.textContent ?? '';
    const snap = root?.querySelector('[data-ph="snap"]')?.textContent ?? '';
    const text = root?.innerText ?? '';
    return { h, snap, panel: (window as any).__tf.state.panel, text: text.slice(0, 400) };
  });
  rec('panel photo', photo.panel === 'photo');
  rec('Фоторежим', /Фоторежим/.test(photo.h), photo.h);
  rec('Снимок', /Снимок/.test(photo.snap) || /Снимок/.test(photo.text), photo.snap || photo.text.slice(0, 80));
  rec('Наклейки', /Наклейки/.test(photo.text), photo.text.slice(0, 120));
  rec('no EN Snap/Stickers', !/\bSnap\b/.test(photo.text) && !/\bStickers\b/.test(photo.text), photo.text.slice(0, 120));
  await page.screenshot({ path: 'docs/shots/g97/956x440-ru-photo.png' });

  writeFileSync(
    'docs/qa/g97-photo-ru.json',
    JSON.stringify({ rows, photo, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
