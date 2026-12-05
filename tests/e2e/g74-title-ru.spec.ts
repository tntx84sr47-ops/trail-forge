import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT, centerOf, tap } from './helpers/touch';

/**
 * G74: RU title screen — subtitle + «Новый мир» / «Присоединиться к семье» / «Настройки».
 * Emulation 956x440 RU with ?title=1 (dummy server so title stays up).
 */
test('G74: RU title screen copy', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g74', { recursive: true });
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
  await page.goto(APP + '?title=1&gpu=1&server=ws://127.0.0.1:1/tf-ws', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#st-new', { timeout: 90_000 });
  await page.waitForTimeout(500);

  const copy = await page.evaluate(() => {
    const logo = document.querySelector('.st-logo')?.textContent ?? '';
    const sub = document.querySelector('.st-sub')?.textContent ?? '';
    const neu = document.getElementById('st-new')?.textContent ?? '';
    const join = document.getElementById('st-join')?.textContent ?? '';
    const set = document.getElementById('st-settings')?.textContent ?? '';
    const cont = document.getElementById('st-continue')?.textContent ?? null;
    const lang = document.documentElement.lang;
    return { logo, sub, neu, join, set, cont, lang };
  });
  rec('locale RU', copy.lang === 'ru', copy.lang);
  rec('brand Trail Frontier', /Trail Frontier/.test(copy.logo), copy.logo);
  rec('subtitle RU', /Семейное приключение|Лунн/.test(copy.sub), copy.sub);
  rec('Новый мир', /Новый мир/.test(copy.neu), copy.neu);
  rec('Присоединиться к семье', /Присоединиться к семье/.test(copy.join), copy.join);
  rec('Настройки', /Настройки/.test(copy.set), copy.set);
  await page.screenshot({ path: 'docs/shots/g74/956x440-ru-title.png' });

  // Settings screen
  await tap(cdp, await centerOf(page, '#st-settings'), 80);
  await page.waitForSelector('#set-export', { timeout: 30_000 });
  await page.waitForTimeout(400);
  const settings = await page.evaluate(() => {
    const h = document.querySelector('.st-root h2')?.textContent ?? '';
    const lang = [...document.querySelectorAll('.st-root .lb')].map((e) => e.textContent ?? '').find((t) => /Язык|Language/.test(t)) ?? '';
    const exportBtn = document.getElementById('set-export')?.textContent ?? '';
    const importBtn = document.getElementById('set-import-go')?.textContent ?? '';
    return { h, lang, exportBtn, importBtn };
  });
  rec('settings title Настройки', /Настройки/.test(settings.h), settings.h);
  rec('Язык', /Язык/.test(settings.lang), settings.lang);
  rec('Показать код игрока', /Показать код игрока/.test(settings.exportBtn), settings.exportBtn);
  rec('Добавить игрока по коду', /Добавить игрока по коду/.test(settings.importBtn), settings.importBtn);
  await page.screenshot({ path: 'docs/shots/g74/956x440-ru-settings.png' });

  writeFileSync(
    'docs/qa/g74-title-ru.json',
    JSON.stringify({ rows, copy, settings, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
