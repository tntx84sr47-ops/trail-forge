import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT, centerOf, tap } from './helpers/touch';

/**
 * G77: RU creator labels — «Создай своего героя», rows, Случайно/Отменить/Готово.
 * Emulation 956x440 RU with ?title=1.
 */
test('G77: RU creator field labels', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g77', { recursive: true });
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
  const cdp = await context.newCDPSession(page);
  const press = async (sel: string) => {
    await page.waitForSelector(sel, { state: 'visible', timeout: 90_000 });
    await tap(cdp, await centerOf(page, sel), 80);
    await page.waitForTimeout(300);
  };

  await page.goto(APP + '?title=1&gpu=1&server=ws://127.0.0.1:1/tf-ws', { waitUntil: 'domcontentloaded' });
  await press('#st-new');
  await press('[data-preset="other"]');
  await press('#age-ok'); // J1 #10: the age screen comes before the creator
  await page.waitForSelector('#cr-save', { timeout: 60_000 });
  await page.waitForTimeout(400);

  const c = await page.evaluate(() => {
    const h = document.querySelector('.st-root h2')?.textContent ?? '';
    const nameLb = document.querySelector('label[for="cr-name"]')?.textContent ?? '';
    const hint = (document.getElementById('cr-name') as HTMLInputElement | null)?.placeholder ?? '';
    const random = document.getElementById('cr-random')?.textContent ?? '';
    const undo = document.getElementById('cr-undo')?.textContent ?? '';
    const save = document.getElementById('cr-save')?.textContent ?? '';
    const lbs = [...document.querySelectorAll('.st-root .lb')].map((e) => e.textContent?.trim() ?? '');
    return { h, nameLb, hint, random, undo, save, lbs };
  });
  rec('locale RU', (await page.evaluate(() => document.documentElement.lang)) === 'ru');
  rec('Создай своего героя', /Создай своего героя/.test(c.h), c.h);
  rec('Имя', /Имя/.test(c.nameLb), c.nameLb);
  rec('name hint', /имя увидят|увидят все/.test(c.hint), c.hint);
  rec('Случайно', /Случайно/.test(c.random), c.random);
  rec('Отменить', /Отменить/.test(c.undo), c.undo);
  rec('Готово', /Готово/.test(c.save), c.save);
  for (const need of ['Телосложение', 'Кожа', 'Причёска', 'Цвет волос', 'Лицо', 'Глаза', 'Веснушки', 'Шапка', 'Рубашка', 'Штаны', 'Обувь', 'Рюкзак', 'Любимый цвет']) {
    rec(need, c.lbs.some((t) => t.includes(need)), c.lbs.filter((t) => t.includes(need.split(' ')[0]!)).join('|') || '(missing)');
  }
  await page.screenshot({ path: 'docs/shots/g77/956x440-ru-creator.png' });

  writeFileSync(
    'docs/qa/g77-creator-ru.json',
    JSON.stringify({ rows, c, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
