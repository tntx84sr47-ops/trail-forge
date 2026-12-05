import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * G23: Hardcore packSteal chip — Family hides it; Hardcore adult steals nearby pack.
 * Local p2 via __TF.game.addPlayer. Emulation 956x440 EN.
 */
test('G23: steal chip hidden in Family, steals pack in Hardcore', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g23', { recursive: true });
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

  // Family: prey nearby with pack → chip must stay hidden
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const g = tf.game ?? (window as any).__TF.game;
    const st = tf.state;
    st.familyMode = true;
    st.parental.profile = 'adult';
    st.parental.hardcoreUnlocked = false;
    if (st.players[st.activeId]) st.players[st.activeId].profile = 'adult';
    g.addPlayer('p2', { profile: 'adult', char: 'hero' });
    const sl = st.slices.p2!;
    sl.player.position.x = st.player.position.x + 1;
    sl.player.position.z = st.player.position.z;
    sl.player.position.y = g.heightAt(sl.player.position.x, sl.player.position.z) + 1;
    st.market.packs = {
      p2: { uid: 'K-test', key: 'wood', qty: 20, from: 'lakeside', paid: 10, t0: st.simTime },
    };
  });
  await page.waitForTimeout(600);
  const famHidden = await page.evaluate(() => {
    const c = document.getElementById('tf-steal-chip');
    return !c || c.hidden;
  });
  rec('Family: steal chip hidden', famHidden);
  await page.screenshot({ path: 'docs/shots/g23/956x440-en-family-hidden.png' });

  // Hardcore: same setup, chip visible, Steal transfers pack
  await page.evaluate(() => {
    const st = (window as any).__tf.state;
    st.familyMode = false;
    st.parental.hardcoreUnlocked = true;
    st.parental.profile = 'adult';
    if (st.players[st.activeId]) st.players[st.activeId].profile = 'adult';
    if (st.players.p2) st.players.p2.profile = 'adult';
    st.market.packs = {
      p2: { uid: 'K-test', key: 'wood', qty: 20, from: 'lakeside', paid: 10, t0: st.simTime },
    };
  });
  await page.waitForTimeout(600);
  const chip = await page
    .waitForSelector('#tf-steal-chip', { state: 'visible', timeout: 20_000 })
    .then(() => true)
    .catch(() => false);
  rec('Hardcore: steal chip visible near prey', chip);
  if (!chip) {
    writeFileSync('docs/qa/g23-pack-steal.json', JSON.stringify({ rows }, null, 2));
    await browser.close();
    expect(false).toBeTruthy();
    return;
  }
  await tap(cdp, await centerOf(page, '#tf-steal-chip'), 80);
  await page.waitForTimeout(400);
  const open = await page.evaluate(() => !document.getElementById('tf-steal')?.hidden);
  rec('chip opens steal sheet', open);
  await page.screenshot({ path: 'docs/shots/g23/956x440-en-steal-open.png' });

  await tap(cdp, await centerOf(page, '[data-st="steal"][data-id="p2"]'), 80);
  await page.waitForTimeout(500);
  const after = await page.evaluate(() => {
    const st = (window as any).__tf.state;
    return {
      mine: st.market.packs[st.activeId] ? { key: st.market.packs[st.activeId].key, qty: st.market.packs[st.activeId].qty, uid: st.market.packs[st.activeId].uid } : null,
      theirs: !!st.market.packs.p2,
    };
  });
  rec('Steal moves pack to me', !!after.mine && after.mine.key === 'wood' && after.mine.uid === 'K-test' && !after.theirs, JSON.stringify(after));
  await page.screenshot({ path: 'docs/shots/g23/956x440-en-stolen.png' });

  writeFileSync(
    'docs/qa/g23-pack-steal.json',
    JSON.stringify({ rows, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
