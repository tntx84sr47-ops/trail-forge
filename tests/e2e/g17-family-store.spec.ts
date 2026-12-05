import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * G17: family store panel — Put wood, Take wood, Put/Take unique axe.
 * Emulation 956x440 EN.
 */
test('G17: family store put/take plain + uid', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g17', { recursive: true });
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
    st.familyMode = true;
    if (!st.players[st.activeId]) {
      st.players[st.activeId] = { id: st.activeId, profile: 'adult', char: 'hero', online: true, host: true };
    } else {
      st.players[st.activeId].profile = 'adult';
    }
    st.coins = 40;
    st.inventory = [
      { id: 'wood', qty: 20 },
      { id: 'axe', qty: 1, uid: 'u-axe-g17', g: 3, dur: 55, by: 'dad' },
    ];
    st.market.family = { coins: 10, items: {}, uniq: [] };
    return { coins: st.coins, wood: 20, uid: 'u-axe-g17', famCoins: 10 };
  });
  await page.waitForTimeout(500);

  const chipVisible = await page
    .waitForSelector('#tf-family-chip', { state: 'visible', timeout: 30_000 })
    .then(() => true)
    .catch(() => false);
  rec('family chip visible in Family mode', chipVisible);
  if (!chipVisible) {
    writeFileSync('docs/qa/g17-family-store.json', JSON.stringify({ rows }, null, 2));
    await browser.close();
    expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
    return;
  }
  await tap(cdp, await centerOf(page, '#tf-family-chip'), 80);
  await page.waitForTimeout(400);
  const open = await page.evaluate(() => !document.getElementById('tf-family')?.hidden);
  rec('chip opens family sheet', open);
  await page.screenshot({ path: 'docs/shots/g17/956x440-en-family-open.png' });

  await tap(cdp, await centerOf(page, '[data-fm="qty"][data-n="5"]'), 50);
  await page.waitForTimeout(150);
  await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center' }), '[data-fm="put"][data-what="wood"]');
  await tap(cdp, await centerOf(page, '[data-fm="put"][data-what="wood"]'), 80);
  await page.waitForTimeout(400);
  const afterPut = await page.evaluate(() => {
    const st = (window as any).__tf.state;
    const wood = st.inventory.filter((r: any) => r.id === 'wood' && !r.uid).reduce((a: number, r: any) => a + r.qty, 0);
    return { wood, store: st.market.family.items.wood ?? 0 };
  });
  rec('Put moves wood into store', afterPut.wood === setup.wood - 5 && afterPut.store === 5, JSON.stringify(afterPut));

  await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center' }), '[data-fm="take"][data-what="wood"]');
  await tap(cdp, await centerOf(page, '[data-fm="take"][data-what="wood"]'), 80);
  await page.waitForTimeout(400);
  const afterTake = await page.evaluate(() => {
    const st = (window as any).__tf.state;
    const wood = st.inventory.filter((r: any) => r.id === 'wood' && !r.uid).reduce((a: number, r: any) => a + r.qty, 0);
    return { wood, store: st.market.family.items.wood ?? 0 };
  });
  rec('Take returns wood to bag', afterTake.wood === setup.wood && afterTake.store === 0, JSON.stringify(afterTake));

  await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center' }), `[data-fm="putu"][data-id="${setup.uid}"]`);
  await tap(cdp, await centerOf(page, `[data-fm="putu"][data-id="${setup.uid}"]`), 80);
  await page.waitForTimeout(400);
  const afterUidPut = await page.evaluate((uid) => {
    const st = (window as any).__tf.state;
    return {
      inBag: st.inventory.some((r: any) => r.uid === uid),
      inStore: (st.market.family.uniq ?? []).some((r: any) => r.uid === uid),
      g: (st.market.family.uniq ?? []).find((r: any) => r.uid === uid)?.g,
    };
  }, setup.uid);
  rec('Put unique axe into store', !afterUidPut.inBag && afterUidPut.inStore && afterUidPut.g === 3, JSON.stringify(afterUidPut));
  await page.screenshot({ path: 'docs/shots/g17/956x440-en-family-uid.png' });

  await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center' }), `[data-fm="takeu"][data-id="${setup.uid}"]`);
  await tap(cdp, await centerOf(page, `[data-fm="takeu"][data-id="${setup.uid}"]`), 80);
  await page.waitForTimeout(400);
  const afterUidTake = await page.evaluate((uid) => {
    const st = (window as any).__tf.state;
    const row = st.inventory.find((r: any) => r.uid === uid);
    return {
      inBag: !!row,
      inStore: (st.market.family.uniq ?? []).some((r: any) => r.uid === uid),
      g: row?.g,
      dur: row?.dur,
    };
  }, setup.uid);
  rec('Take unique axe back with grade', afterUidTake.inBag && !afterUidTake.inStore && afterUidTake.g === 3 && afterUidTake.dur === 55, JSON.stringify(afterUidTake));

  writeFileSync(
    'docs/qa/g17-family-store.json',
    JSON.stringify({ rows, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
