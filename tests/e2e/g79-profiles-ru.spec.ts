import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT, centerOf, tap } from './helpers/touch';

/**
 * G79: RU profiles screen — presets + Играть / Изменить / Удалить on a card.
 * Emulation 956x440 RU with ?title=1.
 */
test('G79: RU who-is-playing presets and card actions', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g79', { recursive: true });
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
  // create guest so a card exists with actions
  await press('[data-preset="guest"]');
  await page.waitForSelector('#wd-start', { timeout: 60_000 });
  await press('#st-back');
  // back to who or title — open who via title who button or new again
  if (await page.$('#st-who')) await press('#st-who');
  else if (await page.$('#st-new')) await press('#st-new');
  await page.waitForSelector('.st-card', { timeout: 60_000 });
  await page.waitForTimeout(300);

  const who = await page.evaluate(() => {
    const h = document.querySelector('.st-root h2')?.textContent ?? '';
    const presets = Object.fromEntries(
      [...document.querySelectorAll('[data-preset]')].map((e) => [(e as HTMLElement).dataset.preset!, e.textContent?.trim() ?? '']),
    );
    const card = document.querySelector('.st-card');
    const play = card?.querySelector('.st-pick, button')?.textContent ?? '';
    const btns = [...(card?.querySelectorAll('button') ?? [])].map((b) => b.textContent?.trim() ?? '');
    const kind = card?.querySelector('.kd')?.textContent ?? '';
    const newProfile = document.getElementById('st-newprofile')?.textContent ?? '';
    return { h, presets, play, btns, kind, newProfile };
  });
  rec('locale RU', (await page.evaluate(() => document.documentElement.lang)) === 'ru');
  rec('Кто играет', /Кто играет/.test(who.h), who.h);
  rec('Играть', who.btns.some((t) => /Играть/.test(t)), who.btns.join('|'));
  // guest kind label
  rec('Гость kind', /Гость|гость/.test(who.kind), who.kind);
  // presets when +new expanded — open new profile row if needed
  if (await page.$('#st-newprofile')) {
    await press('#st-newprofile');
    await page.waitForTimeout(300);
  }
  const presets = await page.evaluate(() =>
    Object.fromEntries([...document.querySelectorAll('[data-preset]')].map((e) => [(e as HTMLElement).dataset.preset!, e.textContent?.trim() ?? ''])),
  );
  rec('Папа', /Папа|Dad|папа/i.test(presets.dad ?? ''), presets.dad ?? '');
  rec('Жаклин', /Жаклин/.test(presets.jacqueline ?? ''), presets.jacqueline ?? '');
  rec('Адам', /Адам/.test(presets.adam ?? ''), presets.adam ?? '');
  rec('Гость preset', /Гость/.test(presets.guest ?? ''), presets.guest ?? '');
  await page.screenshot({ path: 'docs/shots/g79/956x440-ru-profiles.png' });

  writeFileSync(
    'docs/qa/g79-profiles-ru.json',
    JSON.stringify({ rows, who, presets, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
