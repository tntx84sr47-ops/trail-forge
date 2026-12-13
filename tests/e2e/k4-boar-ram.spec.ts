/* COMBAT K4 — a boar that rams a player standing their ground stops at the body and reels (real client, Hardcore,
   956x440, night): its mode goes stagger after the strike, it stays outside the body, and the banner says so (RU/EN
   text, no new sound). Separation counters are live at window.__tfB1.sep.
   Shot: docs/shots/k4-boar-ram-956x440.png (the boar reeling in front of the player, banner line). */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';
import { launchQuiet } from './helpers/quiet-hints'; // ==== LIVEOPS ==== E2E-SWEEP-REST: one-time tips took the banner this spec reads

/* eslint-disable @typescript-eslint/no-explicit-any */
const VP = { width: 956, height: 440 };

test('K4: a boar rams a still player, stops at the body and reels', async () => {
  test.setTimeout(180_000);
  const { browser, page, cdp } = await launchQuiet(VP); // ==== LIVEOPS ====
  await page.addStyleTag({ content: '#q1-scene,.q1-scene,#tf-horse-aa,.toast-item{display:none!important}' });
  await tap(cdp, { x: VP.width * 0.5, y: VP.height * 0.3 });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    st.timeOfDay = 0.9;
    st.familyMode = false;
    st.parental.hardcoreUnlocked = true;
    st.resources = st.resources.filter((r: any) => Math.hypot(r.x - st.player.position.x, r.z - st.player.position.z) > 20);
    const p = st.player.position;
    p.x += 40;
    p.z -= 25;
    p.y = tf.heightAt(p.x, p.z) + 0.1;
    const yaw = 0.6;
    tf.command({ type: 'look', yaw, pitch: -0.15 });
    Object.assign(st.companions.jacqueline, { controller: 'ai', mode: 'wait', x: p.x - 60, z: p.z - 60 });
    st.pet.x = p.x - 30;
    st.pet.z = p.z - 30;
    st.combat.mobs = [];
    const x = p.x + Math.sin(yaw) * 3;
    const z = p.z + Math.cos(yaw) * 3;
    st.combat.mobs.push({ uid: 'k4_boar', id: 'touched_boar', x, y: tf.heightAt(x, z), z, yaw: yaw + Math.PI, mode: 'idle', t: 0, bar: 400, barMax: 400, home: { x, z }, target: null });
  });
  const sample = () =>
    page.evaluate(() => {
      const st = (window as any).__tf.state;
      st.timeOfDay = 0.9;
      if (st.quests?.scenes) st.quests.scenes.length = 0;
      st.vitals.health = st.vitals.maxHealth ?? 100; // stay up: this checks the boar, not the player
      const m = st.combat.mobs.find((q: any) => q.uid === 'k4_boar');
      const p = st.player.position;
      const b1 = (window as any).__tfB1;
      return { mode: m?.mode ?? 'gone', t: m?.t ?? 0, d: m ? Math.hypot(m.x - p.x, m.z - p.z) : -1, sim: st.simTime as number, cue: b1?.cues?.last ?? '', sep: b1?.sep?.ticks ?? 0 };
    });
  const t0 = (await sample()).sim;
  let attacked = false;
  let reeled: Awaited<ReturnType<typeof sample>> | null = null;
  while (!reeled) {
    const s = await sample();
    if (s.mode === 'attack') attacked = true;
    if (attacked && s.mode === 'stagger') reeled = s;
    if (s.sim - t0 > 25) break;
    await page.waitForTimeout(60);
  }
  // turn the camera to the side so the reeling boar is not hidden behind the hero
  await page.evaluate(() => (window as any).__tf.command({ type: 'look', yaw: 0.6 + 1.2, pitch: -0.25 }));
  await page.waitForTimeout(250);
  const after = await sample();
  console.log('K4 boar ram', { attacked, reeled, after });
  await page.screenshot({ path: 'docs/shots/k4-boar-ram-956x440.png' });
  expect(attacked).toBe(true);
  expect(reeled).not.toBeNull();
  expect(reeled!.d).toBeGreaterThan(0.6); // stopped at the body, not inside it
  expect(after.cue).toMatch(/boar rammed into you|Кабан врезался/); // the banner line (cueStats.last holds the text shown)
  expect(after.sep).toBeGreaterThan(0);
  await browser.close();
});
