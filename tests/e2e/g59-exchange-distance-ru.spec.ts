import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT, centerOf, tap } from './helpers/touch';

/**
 * G59: RU exchange chip/rows show meters («Обмен (1) · N м»).
 * Local p2. Emulation 956x440 RU.
 */
test('G59: RU exchange chip shows distance meters', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g59', { recursive: true });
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
    const g = tf.game ?? (window as any).__TF.game;
    const st = tf.state;
    st.parental.profile = 'adult';
    if (st.players[st.activeId]) st.players[st.activeId].profile = 'adult';
    const ok = g.addPlayer('p2', { profile: 'adult', char: 'hero' });
    const sl = st.slices.p2;
    if (!sl) return { ok: false };
    sl.player.position.x = st.player.position.x + 3.1;
    sl.player.position.z = st.player.position.z;
    sl.player.position.y = g.heightAt(sl.player.position.x, sl.player.position.z) + 1;
    return { ok };
  });
  rec('p2 nearby', !!setup.ok);
  await page.waitForTimeout(700);

  const chip = await page
    .waitForSelector('#tf-exch-chip', { state: 'visible', timeout: 30_000 })
    .then(() => true)
    .catch(() => false);
  rec('exchange chip visible', chip);
  if (!chip) {
    writeFileSync('docs/qa/g59-exchange-distance-ru.json', JSON.stringify({ rows }, null, 2));
    await browser.close();
    expect(false).toBeTruthy();
    return;
  }
  const chipInfo = await page.evaluate(() => {
    const c = document.getElementById('tf-exch-chip') as HTMLElement;
    return { text: c.textContent ?? '', dist: c.dataset.dist ?? '', n: c.dataset.n ?? '' };
  });
  rec(
    'RU chip Обмен + м',
    /Обмен\s*\(1\)/.test(chipInfo.text) && /\d+(\.\d+)?\s*м/.test(chipInfo.text) && Number(chipInfo.dist) > 0,
    JSON.stringify(chipInfo),
  );
  await page.screenshot({ path: 'docs/shots/g59/956x440-ru-chip-dist.png' });

  await tap(cdp, await centerOf(page, '#tf-exch-chip'), 80);
  await page.waitForTimeout(400);
  const row = await page.evaluate(() => {
    const r = document.querySelector('.tf-exch-row[data-cand="p2"]') as HTMLElement | null;
    const invite = document.querySelector('[data-ex="invite"][data-id="p2"]')?.textContent ?? '';
    return { exists: !!r, dist: r?.dataset.dist ?? '', text: r?.textContent ?? '', invite };
  });
  rec(
    'RU invite row м + Пригласить',
    row.exists && Number(row.dist) > 0 && /\d+(\.\d+)?\s*м/.test(row.text) && /Пригласить/.test(row.invite),
    JSON.stringify(row),
  );
  await page.screenshot({ path: 'docs/shots/g59/956x440-ru-invite-dist.png' });

  writeFileSync(
    'docs/qa/g59-exchange-distance-ru.json',
    JSON.stringify({ rows, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
