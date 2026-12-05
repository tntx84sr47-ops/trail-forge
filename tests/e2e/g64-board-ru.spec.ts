import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT, centerOf, tap } from './helpers/touch';

/**
 * G64: RU work board — «Доска» / «Доска заказов» / «Вывесить».
 * Emulation 956x440 RU.
 */
test('G64: RU work board chip and post copy', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g64', { recursive: true });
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
    const st = tf.state;
    const v = st.villages[0];
    st.player.position.x = v.center.x;
    st.player.position.z = v.center.z;
    st.player.position.y = tf.game.heightAt(v.center.x, v.center.z) + 1;
    st.coins = 200;
  });
  await page.waitForTimeout(600);

  const chip = await page
    .waitForSelector('#tf-board-chip', { state: 'visible', timeout: 30_000 })
    .then(() => true)
    .catch(() => false);
  rec('board chip visible', chip);
  if (!chip) {
    writeFileSync('docs/qa/g64-board-ru.json', JSON.stringify({ rows }, null, 2));
    await browser.close();
    expect(false).toBeTruthy();
    return;
  }
  const chipText = await page.evaluate(() => document.getElementById('tf-board-chip')?.textContent ?? '');
  rec('chip Доска', /Доска/.test(chipText), chipText);

  await tap(cdp, await centerOf(page, '#tf-board-chip'), 80);
  await page.waitForTimeout(400);
  const sheet = await page.evaluate(() => {
    const h = document.querySelector('#tf-board .tf-board-head h3, #tf-board h3')?.textContent ?? '';
    const post = document.querySelector('#tf-board [data-wo="post"]')?.textContent ?? '';
    const claim = document.querySelector('#tf-board [data-wo="claim"]')?.textContent ?? '';
    const escrow = [...document.querySelectorAll('#tf-board .tf-board-muted')].map((e) => e.textContent ?? '').join(' | ');
    return { h, post, claim, escrow, open: !document.getElementById('tf-board')?.hidden };
  });
  rec('sheet Доска заказов', sheet.open && /Доска заказов/.test(sheet.h), sheet.h);
  rec('Post Вывесить', /Вывесить/.test(sheet.post), sheet.post);
  rec('Claim Забрать ящик', /Забрать ящик/.test(sheet.claim), sheet.claim);
  rec('Эскроу copy', /Эскроу/.test(sheet.escrow), sheet.escrow.slice(0, 80));
  await page.screenshot({ path: 'docs/shots/g64/956x440-ru-board-open.png' });

  writeFileSync(
    'docs/qa/g64-board-ru.json',
    JSON.stringify({ rows, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
