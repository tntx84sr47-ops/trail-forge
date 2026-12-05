import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT, centerOf, tap } from './helpers/touch';

/**
 * G56: RU steal chip shows meters («Отобрать · N м»).
 * Emulation 956x440 RU. Local p2.
 */
test('G56: RU steal chip shows distance meters', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g56', { recursive: true });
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

  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const g = tf.game ?? (window as any).__TF.game;
    const st = tf.state;
    st.familyMode = false;
    st.parental.hardcoreUnlocked = true;
    st.parental.profile = 'adult';
    if (st.players[st.activeId]) st.players[st.activeId].profile = 'adult';
    g.addPlayer('p2', { profile: 'adult', char: 'hero' });
    const sl = st.slices.p2!;
    sl.player.position.x = st.player.position.x + 1.4;
    sl.player.position.z = st.player.position.z;
    sl.player.position.y = g.heightAt(sl.player.position.x, sl.player.position.z) + 1;
    st.market.packs = {
      p2: { uid: 'K-ru', key: 'wood', qty: 8, from: 'lakeside', paid: 6, t0: st.simTime },
    };
  });
  await page.waitForTimeout(700);

  const chip = await page
    .waitForSelector('#tf-steal-chip', { state: 'visible', timeout: 20_000 })
    .then(() => true)
    .catch(() => false);
  rec('steal chip visible', chip);
  if (!chip) {
    writeFileSync('docs/qa/g56-steal-distance-ru.json', JSON.stringify({ rows }, null, 2));
    await browser.close();
    expect(false).toBeTruthy();
    return;
  }
  const info = await page.evaluate(() => {
    const c = document.getElementById('tf-steal-chip') as HTMLElement;
    return { text: c.textContent ?? '', dist: c.dataset.dist ?? '' };
  });
  rec(
    'RU chip has Отобрать + meters',
    /Отобрать/.test(info.text) && /\d+(\.\d+)?\s*м/.test(info.text) && Number(info.dist) > 0,
    JSON.stringify(info),
  );
  await page.screenshot({ path: 'docs/shots/g56/956x440-ru-chip-dist.png' });

  await tap(cdp, await centerOf(page, '#tf-steal-chip'), 80);
  await page.waitForTimeout(400);
  const row = await page.evaluate(() => {
    const r = document.querySelector('.tf-steal-row[data-from="p2"]') as HTMLElement | null;
    return { text: r?.textContent ?? '', dist: r?.dataset.dist ?? '' };
  });
  rec('RU sheet row shows м', Number(row.dist) > 0 && /\d+(\.\d+)?\s*м/.test(row.text), JSON.stringify(row));
  await page.screenshot({ path: 'docs/shots/g56/956x440-ru-sheet-dist.png' });

  writeFileSync(
    'docs/qa/g56-steal-distance-ru.json',
    JSON.stringify({ rows, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
