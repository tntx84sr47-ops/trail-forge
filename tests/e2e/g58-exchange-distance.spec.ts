import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * G58: exchange chip/rows show distance to nearest candidate.
 * Local p2 via addPlayer. Emulation 956x440 EN.
 */
test('G58: exchange chip shows distance to nearby player', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g58', { recursive: true });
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
    sl.player.position.x = st.player.position.x + 2.5;
    sl.player.position.z = st.player.position.z;
    sl.player.position.y = g.heightAt(sl.player.position.x, sl.player.position.z) + 1;
    return { ok, dist: 2.5 };
  });
  rec('p2 nearby', !!setup.ok, JSON.stringify(setup));
  await page.waitForTimeout(700);

  const chip = await page
    .waitForSelector('#tf-exch-chip', { state: 'visible', timeout: 30_000 })
    .then(() => true)
    .catch(() => false);
  rec('exchange chip visible', chip);
  if (!chip) {
    writeFileSync('docs/qa/g58-exchange-distance.json', JSON.stringify({ rows }, null, 2));
    await browser.close();
    expect(false).toBeTruthy();
    return;
  }
  const chipInfo = await page.evaluate(() => {
    const c = document.getElementById('tf-exch-chip') as HTMLElement;
    return { text: c.textContent ?? '', dist: c.dataset.dist ?? '', n: c.dataset.n ?? '' };
  });
  rec(
    'chip shows Trade (1) · meters',
    /Trade\s*\(1\)/.test(chipInfo.text) && /\d+(\.\d+)?\s*m/.test(chipInfo.text) && Number(chipInfo.dist) > 0 && chipInfo.n === '1',
    JSON.stringify(chipInfo),
  );
  await page.screenshot({ path: 'docs/shots/g58/956x440-en-chip-dist.png' });

  await tap(cdp, await centerOf(page, '#tf-exch-chip'), 80);
  await page.waitForTimeout(400);
  const row = await page.evaluate(() => {
    const r = document.querySelector('.tf-exch-row[data-cand="p2"]') as HTMLElement | null;
    return { exists: !!r, dist: r?.dataset.dist ?? '', text: r?.textContent ?? '' };
  });
  rec(
    'invite row shows actual distance',
    row.exists && Number(row.dist) > 0 && Number(row.dist) <= 12 && /\d+(\.\d+)?\s*m/.test(row.text),
    JSON.stringify(row),
  );
  await page.screenshot({ path: 'docs/shots/g58/956x440-en-invite-dist.png' });

  writeFileSync(
    'docs/qa/g58-exchange-distance.json',
    JSON.stringify({ rows, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
