/* S-ee7c519 — Hardcore (adults), real client 956x440: arrows stuck in a boss all fall off at once when it enters a new
   phase (flung outward, nose-down, the existing quiet thud) — long before the usual BODY_SEC (5 s) drop. S-6d679bd: the boss body shrugs as it does (shots.shrugs).
   No shot: at this distance the shafts are a few pixels; the check is on __tfB1.shots (body / shaken / fell / thuds). */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
test('S-ee7c519: a new boss phase shakes the arrows off', async () => {
  test.setTimeout(180_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.toast-item,#b1DungeonBanner,.thought-layer,#thoughtLayer{display:none!important}' });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    const st = tf.state;
    st.familyMode = false;
    st.parental.hardcoreUnlocked = true;
    st.timeOfDay = 0.45;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    const p = st.player.position;
    p.x += 40; p.z -= 25; p.y = tf.heightAt(p.x, p.z) + 0.1;
    Object.assign(st.companions.jacqueline, { controller: 'ai', mode: 'stay', x: p.x - 20, z: p.z - 20 });
    st.combat.mobs.length = 0;
    tf.command({ type: 'look', yaw: 0.2, pitch: -0.1 });
    const bx = p.x + 3, bz = p.z + 7;
    st.combat.bosses = [{ uid: 'qa_shake', id: 'boss_tinnik', x: bx, y: tf.heightAt(bx, bz), z: bz, yaw: Math.PI, mode: 'idle', t: 0, bar: 1e6, barMax: 1e6, phase: 1, next: 99, cur: null, home: { x: bx, z: bz }, hits: 0 }];
    (window as any).__qaMode = 'idle';
    const hold = () => {
      const b = st.combat.bosses?.find((q: any) => q.uid === 'qa_shake');
      if (b) { b.x = bx; b.z = bz; b.y = tf.heightAt(bx, bz); b.yaw = Math.PI; b.mode = (window as any).__qaMode; b.next = 99; }
      requestAnimationFrame(hold);
    };
    hold();
    // two arrows from the left and the right, side-on into the boss's flanks
    for (const [i, side] of [[0, -1], [1, 1]] as const) {
      const sx = bx + side * 8, sz = bz - 0.6;
      st.projectiles.push({ id: `qa_arrow_${i}`, kind: 'dart', tool: 'bow', x: sx, y: tf.heightAt(sx, sz) + 1.6, z: sz, vx: -side * 18, vy: 0.6, vz: 0, life: 2 });
    }
  });
  const stats = () => page.evaluate(() => ({ ...(window as any).__tfB1.shots, sim: (window as any).__tf.state.simTime as number }));
  await expect.poll(async () => (await stats()).body, { timeout: 60_000 }).toBeGreaterThanOrEqual(1);
  await page.waitForTimeout(300);
  const s0 = await stats();
  console.log('before', JSON.stringify(s0));
  expect(s0.fell).toBe(0);
  await page.evaluate(() => ((window as any).__qaMode = 'phase'));
  await expect.poll(async () => (await stats()).fell, { timeout: 30_000 }).toBeGreaterThanOrEqual(s0.body);
  const s1 = await stats();
  console.log('after', JSON.stringify(s1));
  expect(s1.shaken).toBeGreaterThanOrEqual(s0.body);
  expect(s1.sim - s0.sim, 'fell at the phase change, not after BODY_SEC').toBeLessThan(3);
  expect(s1.thuds).toBeGreaterThanOrEqual(1);
  expect(s1.shrugs, 'S-6d679bd: the boss shrugged as it shook them off').toBeGreaterThanOrEqual(1);
  await browser.close();
});
