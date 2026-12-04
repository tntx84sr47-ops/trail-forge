import { test } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { centerOf, launch, touch } from './helpers/touch';

/**
 * G40b: a finger resting on the market window while the village stock changes by a whole unit must not get the window rebuilt
 * under it (the touchend would hit a removed button and no click would be sent). After the finger lifts, the window catches up.
 * Without the candidate hud.ts guard this FAILs: that is the baseline we hand to Lead.
 */
test('G40b: held finger, signature changes', async () => {
  test.setTimeout(240_000);
  mkdirSync('docs/qa', { recursive: true });
  const { page, cdp } = await launch({ width: 844, height: 390 });
  await page.evaluate(() => { document.getElementById('tutSkip')?.click(); });
  await page.waitForTimeout(800);
  await page.evaluate(() => {
    const tf = (window as any).__tf; tf.goVillageCenter('lakeside'); tf.game.state.coins = 5000;
    tf.command({ type: 'openPanel', panel: 'market' });
  });
  await page.waitForSelector('.mk-sheet');
  await page.waitForTimeout(800);
  const rows: { check: string; status: string; note?: string }[] = [];
  const rec = (check: string, ok: boolean, note?: string) => { rows.push({ check, status: ok ? 'PASS' : 'FAIL', note }); console.log(`${ok ? 'PASS' : 'FAIL'} ${check}${note ? ' :: ' + note : ''}`); };
  const p = await centerOf(page, '[data-mt="packs"]');
  await page.evaluate(() => { (window as any).__g40 = document.querySelector('.mk-sheet'); });
  await touch(cdp, 'touchStart', [{ ...p, id: 1 }]);
  await page.evaluate(() => { const tf = (window as any).__tf; const v = tf.game.state.villages.find((x: any) => x.id === 'lakeside'); v.stock.wood = Math.floor(v.stock.wood) + 3; });
  await page.waitForTimeout(2500);
  const same = await page.evaluate(() => (window as any).__g40 === document.querySelector('.mk-sheet') && document.contains((window as any).__g40));
  rec('window DOM is the same node while the finger is down and the stock changed', same);
  await touch(cdp, 'touchEnd', []);
  await page.waitForTimeout(1500);
  const tabOn = await page.evaluate(() => document.querySelector('[data-mt].on, [data-mt][aria-selected="true"]')?.getAttribute('data-mt'));
  rec('the held tap still selected the packs tab', tabOn === 'packs', String(tabOn));
  await page.evaluate(() => { const tf = (window as any).__tf; const v = tf.game.state.villages.find((x: any) => x.id === 'lakeside'); v.stock.wood = Math.floor(v.stock.wood) + 3; });
  await page.waitForTimeout(2500);
  const swapped = await page.evaluate(() => (window as any).__g40 !== document.querySelector('.mk-sheet'));
  rec('after the finger is up a stock change redraws again (not frozen)', swapped);
  writeFileSync('docs/qa/g40-held-finger-no-redraw.json', JSON.stringify({ viewport: '844x390', rows }, null, 2));
});
