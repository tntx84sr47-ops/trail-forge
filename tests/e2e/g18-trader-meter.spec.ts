import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * G18: trader price meter — chip near trader, Sell via panel, meter drops, second batch pays less.
 * Emulation 956x440 EN.
 */
test('G18: trader meter shows mul and second sale pays less', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g18', { recursive: true });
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
    const t = st.npcs.find((x: any) => x.role === 'trader');
    if (!t) return null;
    st.player.position.x = t.x + 1;
    st.player.position.z = t.z;
    st.player.position.y = tf.game.heightAt(t.x + 1, t.z) + 1;
    st.inventory = [{ id: 'stone', qty: 60 }, { id: 'wood', qty: 5 }];
    st.coins = 20;
    return { tid: t.id };
  });
  rec('trader found near player', !!setup);
  if (!setup) {
    writeFileSync('docs/qa/g18-trader-meter.json', JSON.stringify({ rows }, null, 2));
    await browser.close();
    expect(false).toBeTruthy();
    return;
  }
  await page.waitForTimeout(600);

  const chipVisible = await page
    .waitForSelector('#tf-trader-chip', { state: 'visible', timeout: 30_000 })
    .then(() => true)
    .catch(() => false);
  rec('trader chip visible near trader', chipVisible);
  if (!chipVisible) {
    writeFileSync('docs/qa/g18-trader-meter.json', JSON.stringify({ rows }, null, 2));
    await browser.close();
    expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
    return;
  }
  const chipText = await page.locator('#tf-trader-chip').innerText();
  rec('chip shows price %', /\d+%/.test(chipText), chipText);

  await tap(cdp, await centerOf(page, '#tf-trader-chip'), 80);
  await page.waitForTimeout(400);
  const open = await page.evaluate(() => !document.getElementById('tf-trader')?.hidden);
  rec('chip opens trader sheet', open);
  await page.screenshot({ path: 'docs/shots/g18/956x440-en-trader-open.png' });

  const meterFresh = await page.evaluate(() => {
    const el = document.querySelector('.tf-trader-row[data-item="stone"] .tf-trader-meter');
    return el ? Number((el as HTMLElement).dataset.mul) : 0;
  });
  rec('stone meter starts near 100%', meterFresh >= 95, String(meterFresh));

  await tap(cdp, await centerOf(page, '[data-tr="qty"][data-n="30"]'), 50);
  await page.waitForTimeout(200);
  await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center' }), '[data-tr="sell"][data-item="stone"]');
  const coinsBefore = await page.evaluate(() => (window as any).__tf.state.coins);
  await tap(cdp, await centerOf(page, '[data-tr="sell"][data-item="stone"]'), 80);
  await page.waitForTimeout(500);

  const afterFirst = await page.evaluate((c0) => {
    const st = (window as any).__tf.state;
    const el = document.querySelector('.tf-trader-row[data-item="stone"] .tf-trader-meter');
    const mul = el ? Number((el as HTMLElement).dataset.mul) : 100;
    const recText = document.querySelector('.tf-trader-row[data-item="stone"] .tf-trader-rec')?.textContent ?? '';
    const have = st.inventory.filter((r: any) => r.id === 'stone' && !r.uid).reduce((a: number, r: any) => a + r.qty, 0);
    return { paid: st.coins - c0, mul, recText, have };
  }, coinsBefore);
  rec('first Sell pays coins', afterFirst.paid > 0, JSON.stringify(afterFirst));
  rec('after sale meter drops below 100%', afterFirst.mul < 100, JSON.stringify(afterFirst));
  rec('recovery hint shown', /min|мин|rec|восст|fresh|свеж/i.test(afterFirst.recText), afterFirst.recText);

  const secondPaid = await page.evaluate(() => {
    const st = (window as any).__tf.state;
    const row = st.inventory.find((x: any) => x.id === 'stone' && !x.uid);
    if (!row || row.qty < 30) {
      if (row) row.qty = 30;
      else st.inventory.push({ id: 'stone', qty: 30 });
    }
    const c0 = st.coins;
    (window as any).__tf.command({ type: 'sellToTrader', item: 'stone', qty: 30 });
    return st.coins - c0;
  });
  rec(
    'second 30-stone sale pays less than first',
    secondPaid > 0 && secondPaid < afterFirst.paid,
    JSON.stringify({ first: afterFirst.paid, second: secondPaid }),
  );
  await page.screenshot({ path: 'docs/shots/g18/956x440-en-trader-after.png' });

  writeFileSync(
    'docs/qa/g18-trader-meter.json',
    JSON.stringify({ rows, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
