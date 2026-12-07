import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT, centerOf, tap } from './helpers/touch';

/**
 * G75: RU who + creator + new world copy.
 * Emulation 956x440 RU with ?title=1. Path mirrors G32: New → Other → Save → world.
 */
test('G75: RU who and new-world copy', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g75', { recursive: true });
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
    await page.waitForTimeout(350);
  };

  await page.goto(APP + '?title=1&gpu=1&server=ws://127.0.0.1:1/tf-ws', { waitUntil: 'domcontentloaded' });
  await press('#st-new');
  await page.waitForSelector('[data-preset="dad"]', { timeout: 60_000 });
  await page.waitForTimeout(300);

  const who = await page.evaluate(() => document.querySelector('.st-root h2')?.textContent ?? '');
  rec('locale RU', (await page.evaluate(() => document.documentElement.lang)) === 'ru');
  rec('Кто играет', /Кто играет на этом телефоне/.test(who), who);
  await page.screenshot({ path: 'docs/shots/g75/956x440-ru-who.png' });

  await press('[data-preset="other"]');
  await press('#age-ok'); // J1 #10: the age screen comes before the creator
  await page.waitForSelector('#cr-name', { timeout: 60_000 });
  const creator = await page.evaluate(() => {
    const h = document.querySelector('.st-root h2')?.textContent ?? '';
    const save = document.getElementById('cr-save')?.textContent ?? '';
    return { h, save };
  });
  rec('Создай своего героя', /Создай своего героя|Создай/.test(creator.h), creator.h);
  await page.fill('#cr-name', 'ТестГрок');
  await page.screenshot({ path: 'docs/shots/g75/956x440-ru-creator.png' });
  await press('#cr-save');

  await page.waitForSelector('#wd-start', { timeout: 90_000 });
  await page.waitForTimeout(400);
  const world = await page.evaluate(() => {
    const h = document.querySelector('.st-root h2')?.textContent ?? '';
    const btns = [...document.querySelectorAll('.st-root button')].map((b) => b.textContent?.trim() ?? '');
    const start = document.getElementById('wd-start')?.textContent ?? '';
    const off = document.getElementById('wd-offline')?.textContent ?? '';
    return { h, btns, start, off };
  });
  rec('Новый мир head', /Новый мир/.test(world.h), world.h);
  rec('Семья mode', world.btns.some((t) => /Семья/.test(t)), world.btns.filter((t) => /Семья|Хардкор/.test(t)).join('|'));
  rec('Лунная тропа', world.btns.some((t) => /Лунная тропа/.test(t)), world.btns.filter((t) => /Лун|Флорид/.test(t)).join('|'));
  rec('Начать', /Начать/.test(world.start), world.start);
  rec('Играть без интернета', /Играть без интернета/.test(world.off), world.off);
  await page.screenshot({ path: 'docs/shots/g75/956x440-ru-new-world.png' });

  writeFileSync(
    'docs/qa/g75-new-world-ru.json',
    JSON.stringify({ rows, who, creator, world, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
