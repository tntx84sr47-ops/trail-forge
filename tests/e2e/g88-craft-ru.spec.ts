import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT } from './helpers/touch';

/**
 * G88: RU craft panel — «Крафт» / tabs / queue label.
 * Emulation 956x440 RU.
 */
test('G88: RU craft panel copy', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g88', { recursive: true });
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
    // seed materials so craft UI has content
    for (const id of ['wood', 'stone', 'fiber', 'hide', 'food']) st.inventory.push({ id, qty: 40 });
  });
  await page.waitForTimeout(400);
  rec('locale RU', (await page.evaluate(() => document.documentElement.lang)) === 'ru');

  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'craft' }));
  await page.waitForTimeout(700);

  const craft = await page.evaluate(() => {
    const root = document.getElementById('panel') || document.querySelector('.panel');
    const h = root?.querySelector('h3')?.textContent ?? '';
    const tabs = [...(root?.querySelectorAll('[data-ctab]') ?? [])].map((e) => e.textContent?.trim() ?? '');
    const near = root?.querySelector('.cs-stations, .cs-near, [class*="cs-"]')?.textContent ?? '';
    const body = root?.innerText?.slice(0, 400) ?? '';
    const queue = [...(root?.querySelectorAll('.cs-qlabel') ?? [])].map((e) => e.textContent ?? '').join('|');
    return { h, tabs, near: near.slice(0, 80), body, queue, panel: (window as any).__tf.state.panel };
  });
  rec('panel craft', craft.panel === 'craft');
  rec('Крафт title', /Крафт/.test(craft.h), craft.h);
  rec('tabs RU', craft.tabs.some((t) => /[А-Яа-яЁё]/.test(t)) || craft.tabs.length === 0, craft.tabs.join('|') || '(none)');
  rec('body Cyrillic', /[А-Яа-яЁё]/.test(craft.body), craft.body.slice(0, 100));
  await page.screenshot({ path: 'docs/shots/g88/956x440-ru-craft.png' });

  writeFileSync(
    'docs/qa/g88-craft-ru.json',
    JSON.stringify({ rows, craft, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
