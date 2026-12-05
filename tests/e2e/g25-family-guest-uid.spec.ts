import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * G25: non-host adult guest Put/Take unique uid in Family store (command as guestId).
 * Local guest via __TF.game.addPlayer. Host UI shows the parked axe. Emulation 956x440 EN.
 */
test('G25: guest adult Put/Take unique axe in family store', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g25', { recursive: true });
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
    st.familyMode = true;
    st.parental.profile = 'adult';
    if (st.players[st.activeId]) {
      st.players[st.activeId].profile = 'adult';
      st.players[st.activeId].host = true;
    }
    const ok = g.addPlayer('guest1', { profile: 'adult', char: 'hero' });
    const sl = st.slices.guest1;
    if (!sl || !st.players.guest1) return { ok: false };
    st.players.guest1.host = false;
    st.players.guest1.profile = 'adult';
    sl.player.position.x = st.player.position.x + 1.5;
    sl.player.position.z = st.player.position.z;
    sl.player.position.y = g.heightAt(sl.player.position.x, sl.player.position.z) + 1;
    const axe = { id: 'axe', qty: 1, uid: 'u-axe-g25', g: 2, dur: 38, by: 'dad' };
    sl.inventory = [{ id: 'wood', qty: 4 }, axe];
    sl.coins = 15;
    st.market.family = { coins: 0, items: {}, uniq: [] };
    return { ok, uid: axe.uid, g: axe.g, dur: axe.dur, host: st.activeId, guestHost: !!st.players.guest1.host };
  });
  rec('guest1 non-host adult added', !!setup.ok && setup.guestHost === false, JSON.stringify(setup));
  await page.waitForTimeout(400);

  const putOk = await page.evaluate((uid) => {
    const tf = (window as any).__tf;
    const g = tf.game ?? (window as any).__TF.game;
    const tx = `guest1.${Date.now().toString(36)}.1.aa`;
    const ok = g.command({ type: 'familyPut', uid, txId: tx }, 'guest1');
    const st = tf.state;
    const row = (st.market.family.uniq ?? []).find((r: any) => r.uid === uid);
    const guestInv = st.slices.guest1?.inventory ?? [];
    return {
      ok,
      inStore: !!row,
      g: row?.g,
      dur: row?.dur,
      by: row?.by,
      guestStillHas: guestInv.some((r: any) => r.uid === uid),
    };
  }, setup.uid);
  rec(
    'guest familyPut parks axe in uniq',
    putOk.ok && putOk.inStore && !putOk.guestStillHas && putOk.g === setup.g && putOk.dur === setup.dur,
    JSON.stringify(putOk),
  );

  const chip = await page
    .waitForSelector('#tf-family-chip', { state: 'visible', timeout: 30_000 })
    .then(() => true)
    .catch(() => false);
  rec('family chip visible on host', chip);
  if (!chip) {
    writeFileSync('docs/qa/g25-family-guest-uid.json', JSON.stringify({ rows }, null, 2));
    await browser.close();
    expect(false).toBeTruthy();
    return;
  }
  await tap(cdp, await centerOf(page, '#tf-family-chip'), 80);
  await page.waitForTimeout(400);
  const shown = await page.evaluate((uid) => {
    const take = document.querySelector(`[data-fm="takeu"][data-id="${uid}"]`) as HTMLButtonElement | null;
    const row = document.querySelector(`[data-uid="${uid}"]`);
    return { take: !!take && !take.disabled, row: !!row, text: row?.textContent ?? '' };
  }, setup.uid);
  rec('host sheet lists guest axe for Take', shown.take && shown.row, JSON.stringify(shown));
  await page.screenshot({ path: 'docs/shots/g25/956x440-en-guest-uid-store.png' });

  const takeOk = await page.evaluate((uid) => {
    const tf = (window as any).__tf;
    const g = tf.game ?? (window as any).__TF.game;
    const tx = `guest1.${Date.now().toString(36)}.2.bb`;
    const ok = g.command({ type: 'familyTake', uid, txId: tx }, 'guest1');
    const st = tf.state;
    const row = (st.slices.guest1?.inventory ?? []).find((r: any) => r.uid === uid);
    return {
      ok,
      inStore: (st.market.family.uniq ?? []).some((r: any) => r.uid === uid),
      g: row?.g,
      dur: row?.dur,
      by: row?.by,
      inGuest: !!row,
    };
  }, setup.uid);
  rec(
    'guest familyTake restores same uid/g/dur/by',
    takeOk.ok && takeOk.inGuest && !takeOk.inStore && takeOk.g === setup.g && takeOk.dur === setup.dur && takeOk.by === 'dad',
    JSON.stringify(takeOk),
  );
  await page.screenshot({ path: 'docs/shots/g25/956x440-en-guest-uid-taken.png' });

  writeFileSync(
    'docs/qa/g25-family-guest-uid.json',
    JSON.stringify({ rows, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
