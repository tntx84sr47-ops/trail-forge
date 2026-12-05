import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * G140: clothing strip — tap slot → tap item to equip (owner ask).
 * G158: strip lives in Bag mode only — open inventory first.
 */
test('G140: gear strip equip without bag quest', async () => {
  test.setTimeout(180_000);
  mkdirSync('docs/shots/g140', { recursive: true });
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
  await page.waitForTimeout(700);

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
    // seed crafted boots in bag (as after craft)
    st.inventory.push({ id: 'trail_boots', qty: 1, g: 1, dur: 100, uid: 'e2e_boots' });
    st.inventory.push({ id: 'cloth_hat', qty: 1, g: 0, dur: 100, uid: 'e2e_hat' });
    delete st.equipment.feet;
    delete st.equipment.head;
    if (st.equipQ) {
      delete st.equipQ.feet;
      delete st.equipQ.head;
    }
    // G158: strip is Bag chrome — open inventory
    tf.command({ type: 'openPanel', panel: 'inventory' });
  });
  await page.waitForTimeout(500);

  const strip = await page.evaluate(() => {
    const el = document.getElementById('tf-gear');
    const feet = el?.querySelector('[data-slot="feet"]') as HTMLElement | null;
    return {
      show: !!(el && !el.hidden),
      feet: !!feet,
      hasBadge: !!feet?.querySelector('.tf-gear-badge') || feet?.classList.contains('has'),
    };
  });
  rec('strip visible', strip.show && strip.feet, JSON.stringify(strip));

  await page.evaluate(() => {
    (document.querySelector('#tf-gear [data-slot="feet"]') as HTMLElement | null)?.click();
  });
  await page.waitForTimeout(300);

  const sheet = await page.evaluate(() => {
    const sh = document.getElementById('tf-gear-sheet');
    const wear = sh?.querySelector('[data-wear]') as HTMLElement | null;
    const text = sh?.textContent ?? '';
    const open = !!(sh && !sh.hidden && wear);
    wear?.click();
    return { open, hasWear: !!wear, text: text.slice(0, 160) };
  });
  await page.waitForTimeout(300);

  const worn = await page.evaluate(() => {
    const st = (window as any).__tf.state;
    return { feet: st.equipment?.feet, head: st.equipment?.head };
  });
  rec('sheet opened with wear', sheet.open && sheet.hasWear, sheet.text);
  rec('boots equipped from strip', worn.feet === 'trail_boots', JSON.stringify(worn));

  await page.evaluate(() => {
    (document.querySelector('#tf-gear [data-slot="head"]') as HTMLElement | null)?.click();
  });
  await page.waitForTimeout(200);
  await page.evaluate(() => {
    (document.querySelector('#tf-gear-sheet [data-wear]') as HTMLElement | null)?.click();
  });
  await page.waitForTimeout(200);
  const hat = await page.evaluate(() => (window as any).__tf.state.equipment?.head);
  rec('hat equipped from strip', hat === 'cloth_hat', String(hat));

  const shot = 'docs/shots/g140/956x440-ru.png';
  // reopen feet to show sheet in shot
  await page.evaluate(() => {
    (document.querySelector('#tf-gear [data-slot="feet"]') as HTMLElement | null)?.click();
  });
  await page.waitForTimeout(200);
  await page.screenshot({ path: shot, fullPage: false });
  rec('screenshot', true, shot);

  writeFileSync(
    'docs/qa/G140-LIVE-HUD-MATRIX.md',
    ['# G140 LIVE HUD MATRIX', '', '| check | status | note |', '|---|---|---|', ...rows.map((r) => `| ${r.check} | ${r.status} | ${r.note ?? ''} |`), ''].join('\n'),
  );

  await browser.close();
  expect(rows.filter((r) => r.status === 'FAIL')).toEqual([]);
});
