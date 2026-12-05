import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * G14: village work-order board from woView — chip near village, Post escrow, Cancel refund.
 * Emulation only.
 */
test('G14: work board post → cancel via real taps', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g14', { recursive: true });
  mkdirSync('docs/qa', { recursive: true });
  const rows: { check: string; status: string; note?: string }[] = [];
  const rec = (check: string, ok: boolean, note?: string) => {
    rows.push({ check, status: ok ? 'PASS' : 'FAIL', note });
    console.log(`${ok ? 'PASS' : 'FAIL'} ${check}${note ? ' :: ' + note : ''}`);
  };
  const { browser, page, cdp } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const st = (window as any).__tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
  });
  await page.waitForTimeout(400);
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const v = st.villages[0];
    st.player.position.x = v.center.x;
    st.player.position.z = v.center.z;
    st.player.position.y = tf.game.heightAt(v.center.x, v.center.z) + 1;
    st.coins = 200;
  });
  await page.waitForTimeout(500);
  const chipVisible = await page.waitForSelector('#tf-board-chip', { state: 'visible', timeout: 30_000 }).then(() => true).catch(() => false);
  rec('board chip visible near village', chipVisible);
  if (!chipVisible) {
    writeFileSync('docs/qa/g14-work-board.json', JSON.stringify({ rows }, null, 2));
    await browser.close();
    return;
  }
  await tap(cdp, await centerOf(page, '#tf-board-chip'), 80);
  await page.waitForTimeout(400);
  const open = await page.evaluate(() => !document.getElementById('tf-board')?.hidden);
  rec('chip opens work board', open);
  const npcStrip = await page.evaluate(() => {
    const el = document.querySelector('[data-npc-strip]');
    return { present: !!el, text: el?.textContent?.slice(0, 120) ?? '' };
  });
  rec('hub board shows village NPC stock strip', npcStrip.present && /wood|stone|Wood|Stone|дерев|buying|selling|target|покупа|прода|цели/i.test(npcStrip.text), JSON.stringify(npcStrip));
  await page.screenshot({ path: 'docs/shots/g14/956x440-en-board-open.png' });

  // default post plank ×10 ×2 = 20 escrow; bump pay to 4 via tap if needed — defaults are qty10 pay2 = 20
  await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center' }), '[data-wo="post"]');
  await tap(cdp, await centerOf(page, '[data-wo="pay"][data-n="4"]'), 60);
  await page.waitForTimeout(200);
  await tap(cdp, await centerOf(page, '[data-wo="post"]'), 80);
  await page.waitForTimeout(500);
  const posted = await page.evaluate(() => {
    const st = (window as any).__tf.state;
    const o = st.market?.wo?.orders?.[0];
    return { coins: st.coins, orders: st.market?.wo?.orders?.length ?? 0, esc: o?.esc ?? null, item: o?.item, row: !!document.querySelector('.tf-board-row') };
  });
  rec('Post escrows pay and lists order', posted.orders === 1 && posted.coins === 200 - posted.esc && posted.row, JSON.stringify(posted));

  await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center' }), '[data-wo="cancel"]');
  await tap(cdp, await centerOf(page, '[data-wo="cancel"]'), 80);
  await page.waitForTimeout(400);
  const cancelled = await page.evaluate(() => {
    const st = (window as any).__tf.state;
    return { coins: st.coins, orders: st.market?.wo?.orders?.length ?? 0 };
  });
  rec('Cancel refunds escrow', cancelled.coins === 200 && cancelled.orders === 0, JSON.stringify(cancelled));
  await page.screenshot({ path: 'docs/shots/g14/956x440-en-board-cancelled.png' });

  writeFileSync('docs/qa/g14-work-board.json', JSON.stringify({ rows, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2));
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
