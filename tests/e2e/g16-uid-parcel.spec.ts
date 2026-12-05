import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * G16b: unique uid parcel — send graded axe, claim keeps same uid/grade/dur.
 * Emulation 956x440 EN.
 */
test('G16b: unique uid parcel send → claim preserves instance', async () => {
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
    st.coins = 50;
    if (!st.players[st.activeId]) {
      st.players[st.activeId] = { id: st.activeId, profile: 'adult', char: 'hero', online: true, host: true };
    }
    const axe = { id: 'axe', qty: 1, uid: 'u-axe-g16', g: 2, dur: 40, by: 'smith' };
    st.inventory = [{ id: 'wood', qty: 5 }, axe];
    return { uid: axe.uid, g: axe.g, dur: axe.dur, coins: st.coins };
  });
  await page.waitForTimeout(500);

  const chipVisible = await page.waitForSelector('#tf-parcel-chip', { state: 'visible', timeout: 30_000 }).then(() => true).catch(() => false);
  rec('post chip visible', chipVisible);
  if (!chipVisible) {
    writeFileSync('docs/qa/g16-uid-parcel.json', JSON.stringify({ rows }, null, 2));
    await browser.close();
    expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
    return;
  }
  await tap(cdp, await centerOf(page, '#tf-parcel-chip'), 80);
  await page.waitForTimeout(400);

  const uidBtn = await page.evaluate((uid) => !!document.querySelector(`[data-pv="uid"][data-id="${uid}"]`), setup.uid);
  rec('unique axe listed', uidBtn);
  if (uidBtn) {
    await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center' }), `[data-pv="uid"][data-id="${setup.uid}"]`);
    await tap(cdp, await centerOf(page, `[data-pv="uid"][data-id="${setup.uid}"]`), 70);
    await page.waitForTimeout(200);
  }
  await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center' }), '[data-pv="send"]');
  await tap(cdp, await centerOf(page, '[data-pv="send"]'), 80);
  await page.waitForTimeout(500);

  const sent = await page.evaluate((uid) => {
    const st = (window as any).__tf.state;
    const inBag = st.inventory.some((r: any) => r.uid === uid);
    const p = (st.market?.parcels ?? []).find((x: any) => x.row?.uid === uid);
    return {
      coins: st.coins,
      inBag,
      parcel: p ? { id: p.id, uid: p.row.uid, g: p.row.g, dur: p.row.dur, item: p.item } : null,
      claimShown: !!document.querySelector(`[data-parcel][data-uid="${uid}"] [data-pv="claim"]`),
    };
  }, setup.uid);
  rec(
    'Send moves uid into parcel with grade/dur',
    !sent.inBag && sent.parcel?.uid === setup.uid && sent.parcel?.g === setup.g && sent.parcel?.dur === setup.dur && sent.coins === setup.coins - 2,
    JSON.stringify(sent),
  );
  await page.screenshot({ path: 'docs/shots/g16/956x440-en-uid-sent.png' });

  rec('Claim control shown for uid parcel', sent.claimShown);
  if (sent.claimShown) {
    await page.evaluate((uid) => document.querySelector(`[data-parcel][data-uid="${uid}"] [data-pv="claim"]`)?.scrollIntoView({ block: 'center' }), setup.uid);
    await tap(cdp, await centerOf(page, `[data-parcel][data-uid="${setup.uid}"] [data-pv="claim"]`), 80);
    await page.waitForTimeout(500);
  }
  const final = await page.evaluate((uid) => {
    const st = (window as any).__tf.state;
    const row = st.inventory.find((r: any) => r.uid === uid);
    const waiting = (st.market?.parcels ?? []).length;
    return { row: row ? { uid: row.uid, g: row.g, dur: row.dur, id: row.id, by: row.by } : null, waiting };
  }, setup.uid);
  rec(
    'Claim restores same uid grade dur',
    !!final.row && final.row.uid === setup.uid && final.row.g === setup.g && final.row.dur === setup.dur && final.waiting === 0,
    JSON.stringify(final),
  );
  await page.screenshot({ path: 'docs/shots/g16/956x440-en-uid-claimed.png' });

  writeFileSync(
    'docs/qa/g16-uid-parcel.json',
    JSON.stringify({ rows, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
