import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT } from './helpers/touch';

/**
 * G51: load toast RU copy when bag crosses heavy / over.
 * Emulation 956x440 RU.
 */
test('G51: RU heavy then over load toasts', async () => {
  test.setTimeout(180_000);
  mkdirSync('docs/shots/g51', { recursive: true });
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
  });
  await page.waitForTimeout(400);
  rec('locale is RU', (await page.evaluate(() => document.documentElement.lang)) === 'ru');

  await page.evaluate(() => {
    const st = (window as any).__tf.state;
    st.vitals.level = 1;
    st.equipment = { ...(st.equipment || {}), bag: null };
    st.inventory = [{ id: 'stone', qty: 130 }];
  });
  await page.waitForTimeout(800);
  const heavyToast = await page.evaluate(() => {
    const t = document.getElementById('pn-toast');
    return { shown: !!t && !t.hidden, text: t?.textContent ?? '' };
  });
  rec('RU heavy toast', /Тяжело/i.test(heavyToast.text) && /\d+\/\d+/.test(heavyToast.text), JSON.stringify(heavyToast));
  await page.screenshot({ path: 'docs/shots/g51/956x440-ru-heavy.png' });

  await page.evaluate(() => {
    (window as any).__tf.state.inventory = [{ id: 'stone', qty: 180 }];
  });
  await page.waitForTimeout(800);
  const overToast = await page.evaluate(() => {
    const t = document.getElementById('pn-toast');
    return { shown: !!t && !t.hidden, text: t?.textContent ?? '' };
  });
  rec('RU over toast', /Перегруз/i.test(overToast.text) && /медлен/i.test(overToast.text), JSON.stringify(overToast));
  await page.screenshot({ path: 'docs/shots/g51/956x440-ru-over.png' });

  writeFileSync(
    'docs/qa/g51-load-toast-ru.json',
    JSON.stringify({ rows, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
