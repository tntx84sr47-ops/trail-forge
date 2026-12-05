import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * G53: trader chip shows recovery minutes after a big sale (sat > 0.5).
 * Emulation 956x440 EN.
 */
test('G53: trader chip shows recovery ETA when saturated', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g53', { recursive: true });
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
    st.inventory = [{ id: 'stone', qty: 80 }];
    st.coins = 10;
    return { tid: t.id };
  });
  rec('trader near player', !!setup);
  if (!setup) {
    writeFileSync('docs/qa/g53-trader-recovery-chip.json', JSON.stringify({ rows }, null, 2));
    await browser.close();
    expect(false).toBeTruthy();
    return;
  }
  await page.waitForTimeout(600);

  const chipVisible = await page
    .waitForSelector('#tf-trader-chip', { state: 'visible', timeout: 30_000 })
    .then(() => true)
    .catch(() => false);
  rec('trader chip visible', chipVisible);
  const fresh = await page.evaluate(() => {
    const c = document.getElementById('tf-trader-chip') as HTMLElement;
    return { text: c?.textContent ?? '', mul: c?.dataset.mul ?? '', rec: c?.dataset.rec ?? '' };
  });
  rec('fresh chip near 100% without recovery', Number(fresh.mul) >= 95 && !fresh.rec, JSON.stringify(fresh));
  await page.screenshot({ path: 'docs/shots/g53/956x440-en-chip-fresh.png' });

  await tap(cdp, await centerOf(page, '#tf-trader-chip'), 80);
  await page.waitForTimeout(400);
  await tap(cdp, await centerOf(page, '[data-tr="qty"][data-n="30"]'), 50);
  await page.waitForTimeout(150);
  await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center' }), '[data-tr="sell"][data-item="stone"]');
  await tap(cdp, await centerOf(page, '[data-tr="sell"][data-item="stone"]'), 80);
  await page.waitForTimeout(400);
  // close sheet so chip updates while visible
  await page.evaluate(() => {
    const x = document.querySelector('#tf-trader [data-tr="x"]') as HTMLElement | null;
    x?.click();
  });
  await page.waitForTimeout(500);

  const sat = await page.evaluate(() => {
    const c = document.getElementById('tf-trader-chip') as HTMLElement;
    return { text: c?.textContent ?? '', mul: c?.dataset.mul ?? '', rec: c?.dataset.rec ?? '', hidden: !!c?.hidden };
  });
  rec(
    'saturated chip shows % and recovery min',
    !sat.hidden && Number(sat.mul) < 95 && Number(sat.rec) >= 1 && /min/i.test(sat.text),
    JSON.stringify(sat),
  );
  await page.screenshot({ path: 'docs/shots/g53/956x440-en-chip-recovery.png' });

  writeFileSync(
    'docs/qa/g53-trader-recovery-chip.json',
    JSON.stringify({ rows, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
