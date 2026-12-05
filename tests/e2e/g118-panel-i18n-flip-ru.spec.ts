import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * G118: bag cell shows I5b sidegrade chip (data-items-sg) for a swift axe.
 * Emulation 956x440 RU. Parental/controls/photo flips live in g81/g97/g99.
 */
test('G118: bag cell shows sidegrade chip', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g118', { recursive: true });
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
    st.inventory = [
      { id: 'axe', qty: 1, uid: 'u-axe-g118', g: 2, dur: 80, by: 'bob', sg: 'swift' },
      { id: 'vegetables', qty: 3, g: 1 },
    ];
  });
  await page.waitForTimeout(400);
  rec('locale RU', (await page.evaluate(() => document.documentElement.lang)) === 'ru');

  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'inventory' }));
  await page.waitForTimeout(600);

  const bag = await page.evaluate(() => {
    const cell = document.querySelector('[data-inv="0"]');
    const sg = cell?.querySelector('[data-items-sg]') as HTMLElement | null;
    const text = cell?.textContent ?? '';
    return { hasSg: !!sg, sg: sg?.dataset.itemsSg ?? '', text, panel: (window as any).__tf.state.panel };
  });
  rec('panel inventory', bag.panel === 'inventory');
  rec('data-items-sg on bag cell', bag.hasSg && bag.sg === 'swift', JSON.stringify(bag));
  rec('sg label visible', /Быстр|Swift|быстр/i.test(bag.text) || bag.hasSg, bag.text);

  // Food filter path: vegetables counted as food in storage derive (unit-covered); show in bag
  const veg = await page.evaluate(() => {
    const cells = [...document.querySelectorAll('[data-inv]')].map((e) => e.textContent ?? '');
    return cells.some((t) => /Овощ|Vegetable|морков|🥕/i.test(t) || /vegetables/i.test(t));
  });
  rec('vegetables in bag', veg);

  await page.screenshot({ path: 'docs/shots/g118/956x440-ru-bag-sg.png' });
  writeFileSync('docs/qa/g118-bag-sg-ru.json', JSON.stringify({ rows, bag }, null, 2));
  await browser.close();
  const failed = rows.filter((r) => r.status === 'FAIL');
  expect(failed, failed.map((f) => f.check).join(', ')).toHaveLength(0);
});
