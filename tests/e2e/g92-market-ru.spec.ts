import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT } from './helpers/touch';

/**
 * G92: RU village market — «Рынок деревни» / tabs / Купить·Продать / монет.
 * Emulation 956x440 RU near lakeside.
 */
test('G92: RU market panel copy', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g92', { recursive: true });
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
    st.coins = 500;
    st.inventory = [
      { id: 'wood', qty: 40 },
      { id: 'stone', qty: 20 },
    ];
    if (typeof tf.goVillageCenter === 'function') tf.goVillageCenter('lakeside');
  });
  await page.waitForTimeout(500);
  rec('locale RU', (await page.evaluate(() => document.documentElement.lang)) === 'ru');

  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'market' }));
  await page.waitForTimeout(600);

  const mk = await page.evaluate(() => {
    const root = document.getElementById('panel') || document.querySelector('.panel');
    const h = root?.querySelector('h3')?.textContent ?? '';
    const wallet = root?.querySelector('.mk-wallet')?.textContent ?? '';
    const tabs = [...(root?.querySelectorAll('[data-mt]') ?? [])].map((e) => e.textContent ?? '');
    const buy = root?.querySelector('[data-mb]')?.textContent ?? '';
    const sell = root?.querySelector('[data-ms]')?.textContent ?? '';
    const note = root?.querySelector('.mk-note')?.textContent ?? '';
    const none = /Подойдите|Рынок/.test(root?.innerText ?? '');
    return { h, wallet, tabs, buy, sell, note, none, panel: (window as any).__tf.state.panel, text: (root?.innerText ?? '').slice(0, 400) };
  });
  rec('panel market', mk.panel === 'market');
  rec('Рынок деревни', /Рынок деревни/.test(mk.h), mk.h);
  rec('монет', /монет/.test(mk.wallet), mk.wallet);
  rec('tabs RU', mk.tabs.some((t) => /Товары/.test(t)) && mk.tabs.some((t) => /вьюк|Посылк/i.test(t)), mk.tabs.join('|'));
  rec('Купить/Продать or near-copy', (/Купить/.test(mk.buy) && /Продать/.test(mk.sell)) || /Подойдите к деревне/.test(mk.text), `buy=${mk.buy}|sell=${mk.sell}`);
  await page.screenshot({ path: 'docs/shots/g92/956x440-ru-market.png' });

  writeFileSync(
    'docs/qa/g92-market-ru.json',
    JSON.stringify({ rows, mk, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
