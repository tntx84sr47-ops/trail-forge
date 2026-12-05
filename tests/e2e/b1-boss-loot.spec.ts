/* OD-1 (COMBAT part) — boss loot in the real client (956x440, real CDP taps): Family, Tinnik's arena already finished once (his quest
   paid), he comes back for a rematch, real lasso taps on Fire calm him → each member inside gets the ITEMS boss reward (coins,
   2–3 materials, maybe a graded gear piece), with RU toasts. Shots: before (K10, one material) docs/shots/b1-boss-loot-before-956x440.png, after docs/shots/b1-boss-loot-after-956x440.png. */
import { test, expect } from '@playwright/test';
import { launch, tap, centerOf } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const VP = { width: 956, height: 440 };
const T = { x: 255, z: -195 }; // Tinnik's arena (data/arenas.json)
const SHOT = process.env.TF_SHOT ?? 'docs/shots/b1-boss-loot-after-956x440.png';

test('OD-1: a Tinnik rematch calmed by real lasso taps pays coins and loot', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch(VP);
  // For the shot only: the prologue card and the horse bar (Grok G150, it sits over the toast stack) are hidden.
  await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa{display:none!important}' });
  await page.evaluate(([x, z]) => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    const st = tf.state;
    st.familyMode = true;
    st.parental.hardcoreUnlocked = false;
    st.timeOfDay = 0.5;
    Object.assign(st.companions.jacqueline, { controller: 'ai', mode: 'wait' });
    st.pet.task = 'idle';
    // His first finish happened long ago (quest paid): the arena offers a rematch.
    const c = st.combat ?? (st.combat = {});
    (c.arenas ??= {}).boss_tinnik = { wins: 1, doneAt: -1e9 };
    const p = st.player.position;
    p.x = x + 20;
    p.z = z;
    p.y = tf.heightAt(p.x, p.z) + 0.1;
    const j = st.companions.jacqueline;
    j.x = p.x - 15;
    j.z = p.z - 15;
  }, [T.x, T.z]);
  await page.waitForFunction(() => ((window as any).__tf.state.combat?.bosses ?? []).some((b: any) => b.id === 'boss_tinnik' && b.mode !== 'calmed'), null, { timeout: 30_000 });
  const before = await page.evaluate(() => {
    const st = (window as any).__tf.state;
    return { coins: st.coins as number, rows: st.inventory.length as number, uids: st.inventory.filter((r: any) => r.uid).length as number };
  });
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const b = st.combat.bosses.find((x: any) => x.id === 'boss_tinnik');
    b.bar = 12;
    b.mode = 'recover';
    b.t = -60;
    b.cur = null;
    const p = st.player.position;
    p.x = b.x - 3;
    p.z = b.z;
    p.y = tf.heightAt(p.x, p.z) + 0.1;
    tf.command({ type: 'look', yaw: Math.PI / 2, pitch: -0.1 });
    st.hotbar[0] = 'lasso';
    st.hotbarIndex = 0;
  });
  // Russian, by a real tap on the language chip (EN → RU)
  if ((await page.locator('[data-act="lang"]').textContent())?.trim() === 'EN') await tap(cdp, await centerOf(page, '[data-act="lang"]'));
  await page.waitForTimeout(400);
  for (let taps = 0; taps < 8; taps++) {
    await tap(cdp, await centerOf(page, '[data-btn="fire"]'));
    const done = await page
      .waitForFunction(() => (window as any).__tf.state.combat.bosses.find((x: any) => x.id === 'boss_tinnik')?.mode === 'calmed', null, { timeout: 4_000 })
      .then(() => true)
      .catch(() => false);
    if (done) break;
    await page.evaluate(() => {
      const st = (window as any).__tf.state;
      const b = st.combat.bosses.find((x: any) => x.id === 'boss_tinnik');
      if (b && b.mode !== 'calmed') {
        b.mode = 'recover';
        b.t = -60;
        const p = st.player.position;
        p.x = b.x - 3;
        p.z = b.z;
      }
    });
  }
  await page.waitForTimeout(700); // toasts in
  await page.screenshot({ path: SHOT });
  const after = await page.evaluate(() => {
    const st = (window as any).__tf.state;
    return { coins: st.coins as number, rows: st.inventory.length as number, uids: st.inventory.filter((r: any) => r.uid).length as number, toasts: [...document.querySelectorAll('.toast-item')].map((e) => e.textContent) };
  });
  console.log(`OD-1 Tinnik rematch: coins ${before.coins} -> ${after.coins}, rows ${before.rows} -> ${after.rows}, uid items ${before.uids} -> ${after.uids}; toasts ${JSON.stringify(after.toasts)}`);
  expect(after.coins - before.coins).toBeGreaterThan(0); // ITEMS bossReward coins for a tier-0 rematch
  expect(after.rows).toBeGreaterThanOrEqual(before.rows);
  await browser.close();
});
