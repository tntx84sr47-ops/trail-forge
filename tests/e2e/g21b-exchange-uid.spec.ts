import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * G21b: unique uid in P2P exchange — offer graded axe, partner confirms, uid/g/dur preserved.
 * Local second player via __TF.game.addPlayer (no hub). Emulation 956x440 EN.
 */
test('G21b: exchange moves unique axe with grade/dur', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g21', { recursive: true });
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
    const g = tf.game ?? (window as any).__TF.game;
    const st = tf.state;
    st.parental.profile = 'adult';
    if (st.players[st.activeId]) st.players[st.activeId].profile = 'adult';
    const ok = g.addPlayer('p2', { profile: 'adult', char: 'hero' });
    const sl = st.slices.p2;
    if (!sl) return { ok: false };
    sl.player.position.x = st.player.position.x + 2;
    sl.player.position.z = st.player.position.z;
    sl.player.position.y = g.heightAt(sl.player.position.x, sl.player.position.z) + 1;
    sl.coins = 20;
    sl.inventory = [{ id: 'stone', qty: 5 }];
    const axe = { id: 'axe', qty: 1, uid: 'u-axe-g21b', g: 3, dur: 44, by: 'mom' };
    st.inventory = [{ id: 'wood', qty: 5 }, axe];
    st.coins = 10;
    return { ok, uid: axe.uid, g: axe.g, dur: axe.dur, me: st.activeId };
  });
  rec('local p2 added near player', !!setup.ok, JSON.stringify(setup));
  await page.waitForTimeout(600);

  const chip = await page
    .waitForSelector('#tf-exch-chip', { state: 'visible', timeout: 30_000 })
    .then(() => true)
    .catch(() => false);
  rec('exchange chip visible', chip);
  if (!chip) {
    writeFileSync('docs/qa/g21b-exchange-uid.json', JSON.stringify({ rows }, null, 2));
    await browser.close();
    expect(false).toBeTruthy();
    return;
  }
  await tap(cdp, await centerOf(page, '#tf-exch-chip'), 80);
  await page.waitForTimeout(400);
  await tap(cdp, await centerOf(page, '[data-ex="invite"][data-id="p2"]'), 80);
  await page.waitForTimeout(400);
  const opened = await page.evaluate(() => Object.keys((window as any).__tf.state.market?.trades || {}).length);
  rec('Invite opens trade with p2', opened >= 1, String(opened));

  const uidBtn = await page.evaluate((uid) => !!document.querySelector(`[data-ex="uid"][data-id="${uid}"]`), setup.uid);
  rec('unique axe listed in offer UI', uidBtn);
  await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center' }), `[data-ex="uid"][data-id="${setup.uid}"]`);
  await tap(cdp, await centerOf(page, `[data-ex="uid"][data-id="${setup.uid}"]`), 70);
  await page.waitForTimeout(300);

  const offered = await page.evaluate((uid) => {
    const st = (window as any).__tf.state;
    const x = Object.values(st.market.trades)[0] as any;
    const mine = x.offer[st.activeId];
    return {
      uids: mine?.uids ?? [],
      view: mine?.view ?? [],
      offerText: document.querySelector('.tf-exch-offer[data-side="mine"]')?.textContent ?? '',
    };
  }, setup.uid);
  rec(
    'offer includes uid with grade snapshot',
    offered.uids.includes(setup.uid!) && offered.view.some((v: any) => v.uid === setup.uid && v.g === setup.g && v.dur === setup.dur),
    JSON.stringify(offered),
  );
  await page.screenshot({ path: 'docs/shots/g21/956x440-en-uid-offer.png' });

  // p2 offers nothing; both confirm (p2 via game.command with player id)
  const swapped = await page.evaluate((uid) => {
    const tf = (window as any).__tf;
    const g = tf.game ?? (window as any).__TF.game;
    const st = tf.state;
    const x = Object.values(st.market.trades)[0] as any;
    const rev = x.rev;
    g.command({ type: 'exchangeConfirm', id: x.id, rev }, st.activeId);
    const x2 = Object.values(st.market.trades)[0] as any;
    g.command({ type: 'exchangeConfirm', id: x2.id, rev: x2.rev }, 'p2');
    const inMe = st.inventory.some((r: any) => r.uid === uid);
    const inP2 = (st.slices.p2?.inventory ?? []).some((r: any) => r.uid === uid);
    const row = (st.slices.p2?.inventory ?? []).find((r: any) => r.uid === uid);
    return {
      trades: Object.keys(st.market.trades || {}).length,
      inMe,
      inP2,
      g: row?.g,
      dur: row?.dur,
      by: row?.by,
    };
  }, setup.uid);
  rec(
    'confirm moves axe to p2 with grade/dur/by',
    swapped.trades === 0 && !swapped.inMe && swapped.inP2 && swapped.g === setup.g && swapped.dur === setup.dur && swapped.by === 'mom',
    JSON.stringify(swapped),
  );
  await page.screenshot({ path: 'docs/shots/g21/956x440-en-uid-done.png' });

  writeFileSync(
    'docs/qa/g21b-exchange-uid.json',
    JSON.stringify({ rows, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
