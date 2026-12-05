import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT, centerOf, tap } from './helpers/touch';

/**
 * G80: RU pause-menu entries — key labels from i18n (Семья и PIN, Журнал, Шкаф, …).
 * Emulation 956x440 RU.
 */
test('G80: RU menu entry labels', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g80', { recursive: true });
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
  await page.waitForTimeout(500);

  const want: Record<string, RegExp> = {
    parental: /Семья и PIN/,
    journal: /Журнал/,
    album: /Альбом/,
    chat: /Чат/,
    wardrobe: /Шкаф/,
    controls: /Управление/,
    science: /Наука тропы/,
    photo: /Фоторежим/,
    skills: /Навыки/,
    together: /Играть вместе/,
    cart: /Телега и торговля/,
    market: /Рынок/,
    exchange: /Обмен/,
    report: /Сообщить о проблеме/,
    whatsnew: /Что нового/,
    help: /Помощь/,
    save: /Код сохранения/,
    resume: /Продолжить/,
    craft: /Крафт/,
    build: /Стройка/,
  };

  const labels = await page.evaluate(() => {
    const out: Record<string, string> = {};
    for (const el of document.querySelectorAll<HTMLElement>('[data-m]')) {
      const id = el.dataset.m!;
      if (el.getClientRects().length === 0) continue;
      out[id] = (el.textContent ?? '').trim();
    }
    return out;
  });

  for (const [id, re] of Object.entries(want)) {
    const text = labels[id] ?? '';
    rec(`${id} ${re.source}`, !!text && re.test(text), text || '(missing/hidden)');
  }
  await page.screenshot({ path: 'docs/shots/g80/956x440-ru-menu.png' });

  writeFileSync(
    'docs/qa/g80-menu-ru.json',
    JSON.stringify({ rows, labels, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
