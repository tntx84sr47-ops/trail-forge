import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT, centerOf, tap } from './helpers/touch';

/**
 * G66: RU exchange book — «Биржа» / «Купить» / «Продать IOC» / «Забрать».
 * Emulation 956x440 RU.
 */
test('G66: RU exchange book chip and sheet copy', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g66', { recursive: true });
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
  await page.evaluate(() => localStorage.setItem('tf.uiTier', 'full')); // ITEMS I-A2: this spec checks the FULL exchange (touch emulation is LITE by default)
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
    st.inventory = [{ id: 'wood', qty: 30 }];
  });
  await page.waitForTimeout(600);

  const chip = await page
    .waitForSelector('#tf-book-chip', { state: 'visible', timeout: 30_000 })
    .then(() => true)
    .catch(() => false);
  rec('book chip visible', chip);
  if (!chip) {
    writeFileSync('docs/qa/g66-book-ru.json', JSON.stringify({ rows }, null, 2));
    await browser.close();
    expect(false).toBeTruthy();
    return;
  }
  const chipText = await page.evaluate(() => document.getElementById('tf-book-chip')?.textContent ?? '');
  rec('chip Биржа', /Биржа/.test(chipText), chipText);

  await tap(cdp, await centerOf(page, '#tf-book-chip'), 80);
  await page.waitForTimeout(400);
  const sheet = await page.evaluate(() => {
    const open = !document.getElementById('tf-book')?.hidden;
    const h = document.querySelector('#tf-book .tf-book-head h3')?.textContent ?? '';
    const hub = document.querySelector('#tf-book .tf-book-head span')?.textContent ?? '';
    const buy = document.querySelector('#tf-book [data-bk="buy"]')?.textContent ?? '';
    const sell = document.querySelector('#tf-book [data-bk="sell"]')?.textContent ?? '';
    const limit = document.querySelector('#tf-book [data-bk="limit"]')?.textContent ?? '';
    const claim = document.querySelector('#tf-book [data-bk="claim"]')?.textContent ?? '';
    const sideBuy = document.querySelector('#tf-book [data-bk="side"][data-side="buy"]')?.textContent ?? '';
    return { open, h, hub, buy, sell, limit, claim, sideBuy };
  });
  rec('sheet Биржа', sheet.open && /Биржа/.test(sheet.h), sheet.h);
  rec('на хабе / далеко', /на хабе|далеко/.test(sheet.hub), sheet.hub);
  rec('Купить side', /Купить/.test(sheet.sideBuy), sheet.sideBuy);
  rec('Купить IOC', /Купить IOC/.test(sheet.buy), sheet.buy);
  rec('Продать IOC', /Продать IOC/.test(sheet.sell), sheet.sell);
  rec('Лимит', /Лимит/.test(sheet.limit), sheet.limit);
  rec('Забрать', /Забрать/.test(sheet.claim), sheet.claim);
  await page.screenshot({ path: 'docs/shots/g66/956x440-ru-book-open.png' });

  writeFileSync(
    'docs/qa/g66-book-ru.json',
    JSON.stringify({ rows, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
