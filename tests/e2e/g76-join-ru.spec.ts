import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT, centerOf, tap } from './helpers/touch';

/**
 * G76: RU join screen — «Присоединиться к семье» / «Код из 6 букв».
 * Emulation 956x440 RU. Ensures a profile first (guest), then opens Join.
 */
test('G76: RU join family copy', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g76', { recursive: true });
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
  // Seed a profile via New → Guest (no creator), back from world
  await press('#st-new');
  await page.waitForSelector('[data-preset="guest"]', { timeout: 60_000 });
  await press('[data-preset="guest"]');
  // guest skips creator → new world; go back to title
  await page.waitForSelector('#wd-start, #st-back', { timeout: 60_000 });
  if (await page.$('#st-back')) await press('#st-back');
  // may need another back from who → title
  for (let i = 0; i < 3 && !(await page.$('#st-join')); i++) {
    if (await page.$('#st-back')) await press('#st-back');
    else break;
  }
  await page.waitForSelector('#st-join', { timeout: 60_000 });
  await press('#st-join');
  // ensure() may show who again — pick active if needed
  if (await page.$('.st-card button, .st-card [data-id]')) {
    const play = await page.$('.st-card button');
    if (play) await press('.st-card button');
  }
  await page.waitForSelector('#jn-code', { timeout: 60_000 });
  await page.waitForTimeout(300);

  const join = await page.evaluate(() => {
    const h = document.querySelector('.st-root h2')?.textContent ?? '';
    const label = document.querySelector('label[for="jn-code"]')?.textContent ?? '';
    const go = document.getElementById('jn-go')?.textContent ?? '';
    return { h, label, go, lang: document.documentElement.lang };
  });
  rec('locale RU', join.lang === 'ru');
  rec('head Присоединиться', /Присоединиться к семье/.test(join.h), join.h);
  rec('Код из 6 букв', /Код из 6 букв/.test(join.label), join.label);
  rec('go Присоединиться', /Присоединиться к семье/.test(join.go), join.go);
  await page.screenshot({ path: 'docs/shots/g76/956x440-ru-join.png' });

  writeFileSync(
    'docs/qa/g76-join-ru.json',
    JSON.stringify({ rows, join, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
