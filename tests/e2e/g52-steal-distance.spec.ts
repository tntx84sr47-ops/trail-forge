import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * G52: steal chip shows distance (m) to nearest hauler; sheet rows include data-dist.
 * Emulation 956x440 EN. Local p2 via addPlayer.
 */
test('G52: steal chip and row show distance meters', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g52', { recursive: true });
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
    const g = tf.game ?? (window as any).__TF.game;
    const st = tf.state;
    st.familyMode = false;
    st.parental.hardcoreUnlocked = true;
    st.parental.profile = 'adult';
    if (st.players[st.activeId]) st.players[st.activeId].profile = 'adult';
    g.addPlayer('p2', { profile: 'adult', char: 'hero' });
    const sl = st.slices.p2!;
    sl.player.position.x = st.player.position.x + 1.2;
    sl.player.position.z = st.player.position.z;
    sl.player.position.y = g.heightAt(sl.player.position.x, sl.player.position.z) + 1;
    st.market.packs = {
      p2: { uid: 'K-dist', key: 'stone', qty: 12, from: 'lakeside', paid: 8, t0: st.simTime },
    };
  });
  await page.waitForTimeout(700);

  const chip = await page
    .waitForSelector('#tf-steal-chip', { state: 'visible', timeout: 20_000 })
    .then(() => true)
    .catch(() => false);
  rec('steal chip visible', chip);
  if (!chip) {
    writeFileSync('docs/qa/g52-steal-distance.json', JSON.stringify({ rows }, null, 2));
    await browser.close();
    expect(false).toBeTruthy();
    return;
  }
  const chipInfo = await page.evaluate(() => {
    const c = document.getElementById('tf-steal-chip') as HTMLElement;
    return { text: c.textContent ?? '', dist: c.dataset.dist ?? '', n: c.dataset.n ?? '' };
  });
  rec(
    'chip shows meters',
    /\d+(\.\d+)?\s*m/i.test(chipInfo.text) && Number(chipInfo.dist) > 0 && Number(chipInfo.dist) <= 3 && chipInfo.n === '1',
    JSON.stringify(chipInfo),
  );
  await page.screenshot({ path: 'docs/shots/g52/956x440-en-chip-dist.png' });

  await tap(cdp, await centerOf(page, '#tf-steal-chip'), 80);
  await page.waitForTimeout(400);
  const row = await page.evaluate(() => {
    const r = document.querySelector('.tf-steal-row[data-from="p2"]') as HTMLElement | null;
    return { exists: !!r, dist: r?.dataset.dist ?? '', text: r?.textContent ?? '' };
  });
  rec(
    'sheet row shows distance',
    row.exists && Number(row.dist) > 0 && /\d+(\.\d+)?\s*m/i.test(row.text),
    JSON.stringify(row),
  );
  await page.screenshot({ path: 'docs/shots/g52/956x440-en-sheet-dist.png' });

  writeFileSync(
    'docs/qa/g52-steal-distance.json',
    JSON.stringify({ rows, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
