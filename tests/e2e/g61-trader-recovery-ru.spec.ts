import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT, centerOf, tap } from './helpers/touch';

/**
 * G61: RU trader chip shows recovery («Торговец N% · ~M мин»).
 * Emulation 956x440 RU.
 */
test('G61: RU trader chip shows recovery minutes', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g61', { recursive: true });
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
  const cdp = await context.newCDPSession(page);
  await page.waitForTimeout(400);
  rec('locale RU', (await page.evaluate(() => document.documentElement.lang)) === 'ru');

  const setup = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const t = st.npcs.find((x: any) => x.role === 'trader');
    if (!t) return null;
    st.player.position.x = t.x + 1;
    st.player.position.z = t.z;
    st.player.position.y = tf.game.heightAt(t.x + 1, t.z) + 1;
    st.inventory = [{ id: 'stone', qty: 80 }];
    st.coins = 10;
    return { tid: t.id };
  });
  rec('trader near', !!setup);
  if (!setup) {
    writeFileSync('docs/qa/g61-trader-recovery-ru.json', JSON.stringify({ rows }, null, 2));
    await browser.close();
    expect(false).toBeTruthy();
    return;
  }
  await page.waitForTimeout(600);

  const chipVisible = await page
    .waitForSelector('#tf-trader-chip', { state: 'visible', timeout: 30_000 })
    .then(() => true)
    .catch(() => false);
  rec('trader chip visible', chipVisible);
  const fresh = await page.evaluate(() => {
    const c = document.getElementById('tf-trader-chip') as HTMLElement;
    return { text: c?.textContent ?? '', mul: c?.dataset.mul ?? '', rec: c?.dataset.rec ?? '' };
  });
  rec('fresh Торговец 100%', /Торговец/.test(fresh.text) && Number(fresh.mul) >= 95 && !fresh.rec, JSON.stringify(fresh));
  await page.screenshot({ path: 'docs/shots/g61/956x440-ru-chip-fresh.png' });

  await tap(cdp, await centerOf(page, '#tf-trader-chip'), 80);
  await page.waitForTimeout(400);
  await tap(cdp, await centerOf(page, '[data-tr="qty"][data-n="30"]'), 50);
  await page.waitForTimeout(150);
  await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center' }), '[data-tr="sell"][data-item="stone"]');
  await tap(cdp, await centerOf(page, '[data-tr="sell"][data-item="stone"]'), 80);
  await page.waitForTimeout(400);
  await page.evaluate(() => {
    (document.querySelector('#tf-trader [data-tr="x"]') as HTMLElement | null)?.click();
  });
  await page.waitForTimeout(500);

  const sat = await page.evaluate(() => {
    const c = document.getElementById('tf-trader-chip') as HTMLElement;
    return { text: c?.textContent ?? '', mul: c?.dataset.mul ?? '', rec: c?.dataset.rec ?? '', hidden: !!c?.hidden };
  });
  rec(
    'RU chip % · мин',
    !sat.hidden && Number(sat.mul) < 95 && Number(sat.rec) >= 1 && /Торговец/.test(sat.text) && /мин/.test(sat.text),
    JSON.stringify(sat),
  );
  await page.screenshot({ path: 'docs/shots/g61/956x440-ru-chip-recovery.png' });

  writeFileSync(
    'docs/qa/g61-trader-recovery-ru.json',
    JSON.stringify({ rows, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
