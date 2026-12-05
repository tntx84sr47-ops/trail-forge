import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * G16: village post panel — Send parcel to self (postage), Claim at the same market.
 * Live parcelSend / parcelClaim. Emulation 956x440 EN.
 */
test('G16: parcel send → claim via real taps', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g16', { recursive: true });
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

  const setup = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const v = st.villages[0];
    st.player.position.x = v.center.x;
    st.player.position.z = v.center.z;
    st.player.position.y = tf.game.heightAt(v.center.x, v.center.z) + 1;
    st.coins = 100;
    st.inventory = [{ id: 'wood', qty: 20 }, { id: 'stone', qty: 5 }];
    // Ensure active player is addressable as a parcel recipient.
    if (!st.players[st.activeId]) {
      st.players[st.activeId] = { id: st.activeId, profile: 'adult', char: 'hero', online: true, host: true };
    }
    return { coins: st.coins, wood: 20, pid: st.activeId, village: v.id };
  });
  await page.waitForTimeout(500);

  const chipVisible = await page
    .waitForSelector('#tf-parcel-chip', { state: 'visible', timeout: 30_000 })
    .then(() => true)
    .catch(() => false);
  rec('post chip visible at market', chipVisible);
  if (!chipVisible) {
    writeFileSync('docs/qa/g16-parcel-post.json', JSON.stringify({ rows }, null, 2));
    await browser.close();
    expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
    return;
  }
  await tap(cdp, await centerOf(page, '#tf-parcel-chip'), 80);
  await page.waitForTimeout(400);
  const open = await page.evaluate(() => !document.getElementById('tf-parcel')?.hidden);
  rec('chip opens post sheet', open);
  await page.screenshot({ path: 'docs/shots/g16/956x440-en-parcel-open.png' });

  // Select self as recipient if needed, wood ×5
  await page.evaluate((pid) => {
    const btn = document.querySelector(`[data-pv="to"][data-id="${pid}"]`) as HTMLElement | null;
    btn?.click();
  }, setup.pid);
  await page.waitForTimeout(100);
  await tap(cdp, await centerOf(page, '[data-pv="item"][data-id="wood"]'), 50).catch(async () => {
    await page.evaluate(() => (document.querySelector('[data-pv="item"][data-id="wood"]') as HTMLElement | null)?.click());
  });
  await page.waitForTimeout(100);
  await tap(cdp, await centerOf(page, '[data-pv="qty"][data-n="5"]'), 50);
  await page.waitForTimeout(150);
  await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center' }), '[data-pv="send"]');
  await tap(cdp, await centerOf(page, '[data-pv="send"]'), 80);
  await page.waitForTimeout(500);

  const sent = await page.evaluate(() => {
    const st = (window as any).__tf.state;
    const wood = st.inventory.filter((r: any) => r.id === 'wood' && !r.uid).reduce((a: number, r: any) => a + r.qty, 0);
    const waiting = (st.market?.parcels ?? []).filter((p: any) => p.to === st.activeId);
    return { coins: st.coins, wood, waiting: waiting.length, id: waiting[0]?.id };
  });
  rec(
    'Send pays postage and parks parcel',
    sent.coins === setup.coins - 2 && sent.wood === setup.wood - 5 && sent.waiting === 1,
    JSON.stringify({ setup, sent }),
  );
  await page.screenshot({ path: 'docs/shots/g16/956x440-en-parcel-sent.png' });

  const hasClaim = await page.evaluate(() => !!document.querySelector('[data-pv="claim"]'));
  rec('Claim control listed', hasClaim);
  if (hasClaim) {
    await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center' }), '[data-pv="claim"]');
    await tap(cdp, await centerOf(page, '[data-pv="claim"]'), 80);
    await page.waitForTimeout(500);
  }
  const claimed = await page.evaluate(() => {
    const st = (window as any).__tf.state;
    const wood = st.inventory.filter((r: any) => r.id === 'wood' && !r.uid).reduce((a: number, r: any) => a + r.qty, 0);
    const waiting = (st.market?.parcels ?? []).filter((p: any) => p.to === st.activeId).length;
    return { wood, waiting, coins: st.coins };
  });
  rec('Claim returns wood to bag', claimed.wood === setup.wood && claimed.waiting === 0, JSON.stringify(claimed));
  await page.screenshot({ path: 'docs/shots/g16/956x440-en-parcel-claimed.png' });

  writeFileSync(
    'docs/qa/g16-parcel-post.json',
    JSON.stringify({ rows, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
