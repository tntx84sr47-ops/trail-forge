import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT } from './helpers/touch';

/**
 * G115: RU market treasury + unfunded sell — «Казна деревни» / «нет монет».
 * Emulation 956x440 RU. Documents E0 funded-treasury UI (e1-market red when coins=0).
 */
test('G115: RU market treasury and no_coins_short', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g115', { recursive: true });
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
    st.coins = 100;
    st.inventory = [{ id: 'wood', qty: 40 }];
    if (typeof tf.goVillageCenter === 'function') tf.goVillageCenter('lakeside');
    const v = st.villages.find((x: any) => x.id === 'lakeside') || st.villages[0];
    if (v) v.stock.coins = 0; // unfunded — sell shows нет монет
  });
  await page.waitForTimeout(500);
  rec('locale RU', (await page.evaluate(() => document.documentElement.lang)) === 'ru');

  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'market' }));
  await page.waitForTimeout(700);

  const mk = await page.evaluate(() => {
    const root = document.getElementById('panel') || document.querySelector('.panel');
    const treasury = root?.querySelector('[data-treasury]')?.textContent ?? '';
    const woodSell = root?.querySelector('.mk-row[data-k="wood"] .sell, [data-ms="wood"]')?.textContent ?? '';
    const sells = [...(root?.querySelectorAll('[data-ms]') ?? [])].map((e) => e.textContent ?? '');
    const text = root?.innerText ?? '';
    return { treasury, woodSell, sells, text: text.slice(0, 600), panel: (window as any).__tf.state.panel };
  });
  rec('panel market', mk.panel === 'market');
  rec('Казна деревни', /Казна деревни/.test(mk.treasury) && /0/.test(mk.treasury), mk.treasury);
  rec('нет монет on sell', mk.sells.some((s) => /нет монет/i.test(s)) || /нет монет/i.test(mk.woodSell), mk.sells.join(' || ') || mk.woodSell);
  rec('Дерево row localized', /Дерево/.test(mk.text), mk.text.slice(0, 200));
  await page.screenshot({ path: 'docs/shots/g115/956x440-ru-market-treasury.png' });

  // Fund treasury — sell gains become available
  await page.evaluate(() => {
    const st = (window as any).__tf.state;
    const v = st.villages.find((x: any) => x.id === 'lakeside') || st.villages[0];
    if (v) v.stock.coins = 500;
    (window as any).__tf.command({ type: 'openPanel', panel: 'market' });
  });
  await page.waitForTimeout(500);
  const funded = await page.evaluate(() => {
    const root = document.getElementById('panel') || document.querySelector('.panel');
    const treasury = root?.querySelector('[data-treasury]')?.textContent ?? '';
    const woodSell = (root?.querySelector('[data-ms="wood"]') as HTMLElement | null)?.textContent ?? '';
    const disabled = !!(root?.querySelector('[data-ms="wood"]') as HTMLButtonElement | null)?.disabled;
    return { treasury, woodSell, disabled };
  });
  rec('Казна funded', /Казна деревни/.test(funded.treasury) && /[1-9]\d*/.test(funded.treasury), funded.treasury);
  // After funding, sell should show a coin gain (not «нет монет»)
  rec('sell shows gain not нет монет', /Продать/.test(funded.woodSell) && !/нет монет/i.test(funded.woodSell), funded.woodSell);
  await page.screenshot({ path: 'docs/shots/g115/956x440-ru-market-funded.png' });

  writeFileSync('docs/qa/g115-market-treasury-ru.json', JSON.stringify({ rows, mk, funded }, null, 2));
  await browser.close();
  const failed = rows.filter((r) => r.status === 'FAIL');
  expect(failed, failed.map((f) => f.check).join(', ')).toHaveLength(0);
});
