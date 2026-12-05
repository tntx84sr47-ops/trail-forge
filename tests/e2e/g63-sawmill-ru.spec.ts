import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT, centerOf, tap } from './helpers/touch';

/**
 * G63: RU sawmill chip/sheet — «Пилорама», «Запустить», «Забрать».
 * Emulation 956x440 RU.
 */
test('G63: RU sawmill chip and start copy', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g63', { recursive: true });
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
    st.coins = Math.max(st.coins, 50);
    st.inventory = [{ id: 'wood', qty: 12 }];
  });
  await page.waitForTimeout(600);

  const chip = await page
    .waitForSelector('#tf-sawmill-chip', { state: 'visible', timeout: 30_000 })
    .then(() => true)
    .catch(() => false);
  rec('sawmill chip visible', chip);
  if (!chip) {
    writeFileSync('docs/qa/g63-sawmill-ru.json', JSON.stringify({ rows }, null, 2));
    await browser.close();
    expect(false).toBeTruthy();
    return;
  }
  const chipText = await page.evaluate(() => document.getElementById('tf-sawmill-chip')?.textContent ?? '');
  rec('chip Пилорама', /Пилорама/.test(chipText), chipText);

  await tap(cdp, await centerOf(page, '#tf-sawmill-chip'), 80);
  await page.waitForTimeout(400);
  const sheet = await page.evaluate(() => {
    const h = document.querySelector('#tf-sawmill .tf-site-head h3')?.textContent ?? '';
    const start = document.querySelector('#tf-sawmill [data-sm="start"]')?.textContent ?? '';
    const claim = document.querySelector('#tf-sawmill [data-sm="claim"]')?.textContent ?? '';
    const recipe = document.querySelector('#tf-sawmill .tf-site-muted')?.textContent ?? '';
    return { h, start, claim, recipe, open: !document.getElementById('tf-sawmill')?.hidden };
  });
  rec('sheet Пилорама', sheet.open && /Пилорама/.test(sheet.h), sheet.h);
  rec('recipe дерево → доски', /дерево/.test(sheet.recipe) && /доски/.test(sheet.recipe), sheet.recipe);
  rec('Start Запустить', /Запустить/.test(sheet.start), sheet.start);
  rec('Claim Забрать', /Забрать/.test(sheet.claim), sheet.claim);
  await page.screenshot({ path: 'docs/shots/g63/956x440-ru-sawmill-open.png' });

  await tap(cdp, await centerOf(page, '[data-sm="u"][data-n="3"]'), 50);
  await page.waitForTimeout(120);
  await tap(cdp, await centerOf(page, '#tf-sawmill [data-sm="start"]'), 80);
  await page.waitForTimeout(600);
  const queued = await page.evaluate(() => {
    const st = (window as any).__tf.state;
    const wood = st.inventory.filter((r: any) => r.id === 'wood').reduce((a: number, r: any) => a + r.qty, 0);
    const q = document.querySelector('#tf-sawmill .tf-site-scroll')?.textContent ?? '';
    return { wood, q };
  });
  rec('Start consumes wood', queued.wood <= 9, JSON.stringify({ wood: queued.wood }));
  await page.screenshot({ path: 'docs/shots/g63/956x440-ru-sawmill-started.png' });

  writeFileSync(
    'docs/qa/g63-sawmill-ru.json',
    JSON.stringify({ rows, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
