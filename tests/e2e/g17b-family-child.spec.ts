import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * G17b: child in Family mode can Put, Take buttons stay disabled / denied.
 * Emulation 956x440 EN.
 */
test('G17b: child can put into family store but cannot take', async () => {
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

  await page.evaluate(() => {
    const st = (window as any).__tf.state;
    st.familyMode = true;
    if (!st.players[st.activeId]) {
      st.players[st.activeId] = { id: st.activeId, profile: 'child', char: 'adam', online: true, host: true };
    } else {
      st.players[st.activeId].profile = 'child';
      st.players[st.activeId].char = 'adam';
    }
    st.coins = 20;
    st.inventory = [{ id: 'wood', qty: 15 }];
    st.market.family = { coins: 20, items: { stone: 8 }, uniq: [] };
  });
  await page.waitForTimeout(500);

  const chip = await page
    .waitForSelector('#tf-family-chip', { state: 'visible', timeout: 30_000 })
    .then(() => true)
    .catch(() => false);
  rec('family chip visible for child', chip);
  if (!chip) {
    writeFileSync('docs/qa/g17b-family-child.json', JSON.stringify({ rows }, null, 2));
    await browser.close();
    expect(false).toBeTruthy();
    return;
  }
  await tap(cdp, await centerOf(page, '#tf-family-chip'), 80);
  await page.waitForTimeout(400);

  const head = await page.evaluate(() => {
    const h = document.querySelector('#tf-family .tf-family-head span')?.textContent ?? '';
    const takeDisabled = !![...document.querySelectorAll<HTMLButtonElement>('[data-fm="take"]')].every((b) => b.disabled);
    const putEnabled = !!document.querySelector<HTMLButtonElement>('[data-fm="put"][data-what="wood"]:not([disabled])');
    return { h, takeDisabled, putEnabled };
  });
  rec('sheet says put only', /put only|только класть/i.test(head.h), head.h);
  rec('all Take buttons disabled for child', head.takeDisabled);
  rec('Put wood enabled', head.putEnabled);
  await page.screenshot({ path: 'docs/shots/g17/956x440-en-family-child.png' });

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
  rec('child Put moves wood into store', afterPut.wood === 10 && afterPut.store === 5, JSON.stringify(afterPut));

  // Force-enable a Take and try command path to prove rights deny
  const denied = await page.evaluate(() => {
    const st = (window as any).__tf.state;
    const beforeStone = st.market.family.items.stone ?? 0;
    (window as any).__tf.command({ type: 'familyTake', item: 'stone', qty: 1, txId: 'child.take.1.x' });
    return {
      stoneBag: st.inventory.filter((r: any) => r.id === 'stone').reduce((a: number, r: any) => a + r.qty, 0),
      stoneStore: st.market.family.items.stone ?? 0,
      beforeStone,
    };
  });
  rec(
    'child familyTake leaves store untouched',
    denied.stoneBag === 0 && denied.stoneStore === denied.beforeStone,
    JSON.stringify(denied),
  );

  writeFileSync(
    'docs/qa/g17b-family-child.json',
    JSON.stringify({ rows, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
