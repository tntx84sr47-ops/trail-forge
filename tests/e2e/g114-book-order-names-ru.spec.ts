import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT, centerOf, tap } from './helpers/touch';

/**
 * G114: RU book open orders show «Дерево», not raw `wood`.
 * Emulation 956x440 RU — place sell IOC, assert order row.
 */
test('G114: RU book order item names', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g114', { recursive: true });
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
    const v = st.villages[0];
    st.player.position.x = v.center.x;
    st.player.position.z = v.center.z;
    st.player.position.y = tf.game.heightAt(v.center.x, v.center.z) + 1;
    st.coins = 200;
    st.inventory = [{ id: 'wood', qty: 30 }];
  });
  await page.waitForTimeout(600);
  const cdp = await context.newCDPSession(page);
  rec('locale RU', (await page.evaluate(() => document.documentElement.lang)) === 'ru');

  const chip = await page
    .waitForSelector('#tf-book-chip', { state: 'visible', timeout: 30_000 })
    .then(() => true)
    .catch(() => false);
  rec('book chip', chip);
  if (!chip) {
    writeFileSync('docs/qa/g114-book-order-names-ru.json', JSON.stringify({ rows }, null, 2));
    await browser.close();
    expect(false).toBeTruthy();
    return;
  }
  await tap(cdp, await centerOf(page, '#tf-book-chip'), 80);
  await page.waitForTimeout(500);

  // Wood + sell side + resting Limit (IOC needs opposing liquidity)
  await page.evaluate(() => {
    (document.querySelector('#tf-book [data-bk="item"][data-id="wood"]') as HTMLElement | null)?.click();
  });
  await page.waitForTimeout(150);
  const sideSell = '#tf-book [data-bk="side"][data-side="sell"]';
  const hasSide = await page.evaluate((s) => !!document.querySelector(s), sideSell);
  rec('sell side present', hasSide);
  if (hasSide) {
    await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center' }), sideSell);
    await tap(cdp, await centerOf(page, sideSell), 70);
    await page.waitForTimeout(200);
  }
  const limitBtn = '#tf-book [data-bk="limit"]';
  const hasLimit = await page.evaluate((s) => !!document.querySelector(s), limitBtn);
  rec('Лимит present', hasLimit);
  if (hasLimit) {
    await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center' }), limitBtn);
    await tap(cdp, await centerOf(page, limitBtn), 80);
    await page.waitForTimeout(800);
  }

  const ord = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('#tf-book .tf-book-ord')].map((e) => e.textContent ?? '');
    const text = document.querySelector('#tf-book')?.innerText ?? '';
    return { rows, text: text.slice(0, 500) };
  });
  rec('open order exists', ord.rows.length > 0, JSON.stringify(ord.rows));
  rec('order Дерево not wood', ord.rows.some((r) => /Дерево/.test(r)) && !ord.rows.some((r) => /\bwood\b/.test(r)), ord.rows.join('|'));
  rec('Снять', ord.rows.some((r) => /Снять/.test(r)), ord.rows.join('|'));
  await page.screenshot({ path: 'docs/shots/g114/956x440-ru-book-order.png' });

  writeFileSync('docs/qa/g114-book-order-names-ru.json', JSON.stringify({ rows, ord }, null, 2));
  await browser.close();
  const failed = rows.filter((r) => r.status === 'FAIL');
  expect(failed, failed.map((f) => f.check).join(', ')).toHaveLength(0);
});
