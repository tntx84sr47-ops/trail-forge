import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT } from './helpers/touch';

/**
 * G95: RU cart shell — «Телега и торговля» / bag·cart / item names / no-cart or load_info.
 * Emulation 956x440 RU (sell % covered by G26).
 */
test('G95: RU cart shell copy', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g95', { recursive: true });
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
    st.cart = null;
    st.inventory = [{ id: 'wood', qty: 20 }, { id: 'stone', qty: 10 }];
  });
  await page.waitForTimeout(400);
  rec('locale RU', (await page.evaluate(() => document.documentElement.lang)) === 'ru');

  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'cart' }));
  await page.waitForTimeout(500);
  const cart = await page.evaluate(() => {
    const root = document.getElementById('panel') || document.querySelector('.panel');
    const h = root?.querySelector('h3')?.textContent ?? '';
    const hints = [...(root?.querySelectorAll('.hint') ?? [])].map((e) => e.textContent ?? '');
    const rowsTxt = [...(root?.querySelectorAll('.cart-row') ?? [])].map((e) => e.textContent ?? '');
    return { h, hints, rowsTxt, panel: (window as any).__tf.state.panel };
  });
  rec('panel cart', cart.panel === 'cart');
  rec('Телега и торговля', /Телега и торговля/.test(cart.h), cart.h);
  rec('none or load_info', cart.hints.some((t) => /Телеги нет|В телеге/.test(t)), cart.hints.join('|'));
  rec('trader hint', cart.hints.some((t) => /Торговец/.test(t)), cart.hints.join('|'));
  rec('item names RU', cart.rowsTxt.some((t) => /Дерево/.test(t)) && cart.rowsTxt.some((t) => /Камень/.test(t)), cart.rowsTxt.slice(0, 3).join('|'));
  rec('сумка/телега', cart.rowsTxt.some((t) => /сумка/.test(t) && /телега/.test(t)), cart.rowsTxt[0] ?? '');
  await page.screenshot({ path: 'docs/shots/g95/956x440-ru-cart-none.png' });

  writeFileSync(
    'docs/qa/g95-cart-shell-ru.json',
    JSON.stringify({ rows, cart, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
