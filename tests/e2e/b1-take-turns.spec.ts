/* C-B1c — wolves take turns in the real client (Family, 956x440): a pack of 4 around the player never has two wolves
   winding up / biting at once; the others circle just outside reach. Wolves run on the behaviour tree by default. */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const VP = { width: 956, height: 440 };

test('C-B1c: a Family wolf pack takes turns (max 1 winding up at once)', async () => {
  test.setTimeout(180_000);
  const { browser, page, cdp } = await launch(VP);
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    st.familyMode = true;
    st.timeOfDay = 0.45;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    const p = st.player.position;
    p.x += 40; // open meadow, away from the camp crowd (Trailhand, Jacqueline, horse)
    p.z -= 25;
    p.y = tf.heightAt(p.x, p.z) + 0.1;
    const yaw = 0.6;
    tf.command({ type: 'look', yaw, pitch: -0.25 });
    st.combat.mobs = st.combat.mobs.filter((m: any) => Math.hypot(m.x - p.x, m.z - p.z) > 60);
    for (let i = 0; i < 4; i++) {
      const a = yaw + (i - 1.5) * 0.45;
      const x = p.x + Math.sin(a) * 4.5;
      const z = p.z + Math.cos(a) * 4.5;
      st.combat.mobs.push({ uid: `cb1c_${i}`, id: 'touched_wolf', x, y: tf.heightAt(x, z), z, yaw: a + Math.PI, mode: 'approach', t: 0, bar: 60, barMax: 60, home: { x: p.x, z: p.z }, target: st.activeId ?? st.player.id ?? null });
    }
  });
  await tap(cdp, { x: VP.width * 0.5, y: VP.height * 0.3 }); // start tap (on open ground: nothing to open)
  await page.waitForTimeout(1500);
  console.log('C-B1c start', await page.evaluate(() => {
    const st = (window as any).__tf.state;
    const p = st.player.position;
    return { p: [p.x.toFixed(1), p.z.toFixed(1)], active: st.activeId, mobs: st.combat.mobs.filter((m: any) => String(m.uid).startsWith('cb1c_')).map((m: any) => [m.mode, m.target, Math.hypot(m.x - p.x, m.z - p.z).toFixed(1)]) };
  }));
  const usesTree = await page.evaluate(() => (window as any).__tf.state.combat.bt === undefined);
  expect(usesTree).toBe(true); // unset = default list (wolves on the tree)
  let maxAt = 0;
  let tele = 0;
  let shot = false;
  let waitSamples = 0;
  let lookSamples = 0;
  let tipShot = false;
  for (let i = 0; i < 100; i++) {
    const s = await page.evaluate(() => {
      const st = (window as any).__tf.state;
      (document.querySelector('[data-q1="skip"]') as HTMLElement | null)?.click(); // story cards would cover the pack
      if (st.quests?.scenes) st.quests.scenes.length = 0;
      const ms = (window as any).__tf.state.combat.mobs.filter((m: any) => String(m.uid).startsWith('cb1c_'));
      return { busy: ms.filter((m: any) => m.mode === 'telegraph' || m.mode === 'attack').length, tele: ms.filter((m: any) => m.mode === 'telegraph').length, appr: ms.filter((m: any) => m.mode === 'approach').length, wt: ms.filter((m: any) => m.wt).length, look: (window as any).__tfB1.glance?.looking ?? 0 };
    });
    maxAt = Math.max(maxAt, s.busy);
    if (s.tele) tele++;
    if (s.wt) waitSamples++;
    if (s.look) lookSamples++;
    if (!shot && i > 20 && s.tele === 1 && s.wt >= 1) {
      await page.screenshot({ path: 'docs/shots/cb1c-take-turns-956x440.png' });
      shot = true;
    }
    if (!tipShot && (await page.evaluate(() => (window as any).__tfB1.turnTip?.shown ?? 0)) > 0) {
      await page.screenshot({ path: 'docs/shots/cb1h-turn-tip-956x440.png' }); // C-B1h: the Family tip on the banner
      tipShot = true;
    }
    await page.waitForTimeout(100);
  }
  console.log('C-B1c e2e', { maxAt, teleSamples: tele, waitSamples, lookSamples, shot });
  expect(waitSamples).toBeGreaterThan(3); // C-B1e: waiting wolves are flagged (pacing stance)
  expect(maxAt).toBeLessThanOrEqual(1);
  const tip = await page.evaluate(() => (window as any).__tfB1.turnTip as { shown: number; last: string });
  console.log('C-B1h tip', tip, 'dodge', await page.evaluate(() => (window as any).__tfB1.dodge));
  expect(tip.shown).toBe(1); // C-B1h: shown once (then not again within GAP_SEC)
  expect(lookSamples).toBeGreaterThan(3); // C-B1g: a waiting wolf glances at the one biting
  const wv = await page.evaluate(() => (window as any).__tfB1.waitVoice as { played: number; waiting: number });
  console.log('C-B1f waiting sounds', wv);
  expect(wv.played).toBeGreaterThanOrEqual(1); // C-B1f: a waiting wolf breathes (Family) now and then
  expect(tele).toBeGreaterThan(3);
  await browser.close();
});
