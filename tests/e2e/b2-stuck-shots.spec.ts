/* C-B2a — shots you can see (956x440, Family): darts fly as darts and stay stuck in a tree trunk / the ground for a
   few seconds; a net spins open in flight. Screenshot: darts in flight (seen). Stuck shafts are counted, not shot:
   at this camera a spruce's low branches hide its trunk and a shallow dart lies in the grass. Shots are pushed straight into the live game so the camera sees them
   side-on (the rules side — trunks stop shots — is covered by tests/c-b2a-shots.test.ts). */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const VP = { width: 956, height: 440 };

test('C-B2a: darts fly visibly and stick in a trunk and the ground', async () => {
  test.setTimeout(180_000);
  const { browser, page, cdp } = await launch(VP);
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  // a lone living tree on open ground, the hero 6 m in front of it
  const setup = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    st.familyMode = true;
    st.timeOfDay = 0.45;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    const p = st.player.position;
    const t = st.resources.filter((r: any) => r.kind === 'tree' && r.hp > 0).sort((a: any, b: any) => Math.hypot(a.x - p.x - 40, a.z - p.z + 25) - Math.hypot(b.x - p.x - 40, b.z - p.z + 25))[0];
    const yaw = 0.6;
    // tree 4.5 m away, 30° left of the view axis, so the hero does not hide it
    const a = yaw + 0.5;
    p.x = t.x - Math.sin(a) * 4.5;
    p.z = t.z - Math.cos(a) * 4.5;
    p.y = tf.heightAt(p.x, p.z) + 0.1;
    tf.command({ type: 'look', yaw, pitch: -0.15 });
    st.combat.mobs = [];
    return { tx: t.x, tz: t.z, yaw };
  });
  await tap(cdp, { x: VP.width * 0.5, y: VP.height * 0.3 });
  await page.waitForTimeout(800);
  const clear = () =>
    page.evaluate(() => {
      const st = (window as any).__tf.state;
      (document.querySelector('[data-q1="skip"]') as HTMLElement | null)?.click();
      if (st.quests?.scenes) st.quests.scenes.length = 0;
      st.animals.forEach((a: any) => { if (Math.hypot(a.x - st.player.position.x, a.z - st.player.position.z) < 25) a.x += 60; });
    });
  await clear();
  const fire = () =>
    page.evaluate(({ tx, tz, yaw }) => {
      const tf = (window as any).__tf;
      const st = tf.state;
      const g = tf.heightAt(tx, tz);
      // side-on to the camera: shots cross the view from the left at 20 m/s into the trunk
      const rx = Math.cos(yaw);
      const rz = -Math.sin(yaw);
      [1.0, 1.4, 1.8].forEach((h, i) => st.projectiles.push({ id: `cb2a_t${i}_${Date.now()}`, kind: 'dart', x: tx - rx * 9, y: g + h, z: tz - rz * 9 + i * 0.05, vx: rx * 20, vy: 0, vz: rz * 20, life: 3 }));
      // two darts dropping into the grass in front of the tree, one net in flight
      const fx = Math.sin(yaw);
      const fz = Math.cos(yaw);
      [-1, 1].forEach((s, i) => st.projectiles.push({ id: `cb2a_g${i}_${Date.now()}`, kind: 'dart', x: tx - fx * 2.5 + rx * s * 1.4 - rx * 3, y: g + 1.6, z: tz - fz * 2.5 + rz * s * 1.4 - rz * 3, vx: rx * 9, vy: -1, vz: rz * 9, life: 3 }));
      st.projectiles.push({ id: `cb2a_n_${Date.now()}`, kind: 'net', x: tx - rx * 14 - fx * 1.5, y: g + 1.5, z: tz - rz * 14 - fz * 1.5, vx: rx * 12, vy: 1.5, vz: rz * 12, life: 3 });
    }, setup);
  await fire();
  await page.waitForTimeout(220);
  await page.screenshot({ path: 'docs/shots/cb2a-shots-flying-956x440.png' });
  await page.waitForFunction(() => (window as any).__tfB1.shots.tree >= 1, null, { timeout: 15_000 });
  console.log('C-B2a tree hit', await page.evaluate(() => (window as any).__tfB1.shots.last), await page.evaluate(({ tx, tz }) => (window as any).__tf.state.resources.filter((r: any) => r.kind === 'tree' && Math.hypot(r.x - tx, r.z - tz) < 12).map((r: any) => [r.x.toFixed(1), r.z.toFixed(1), r.hp]), setup));
  await page.waitForFunction(() => (window as any).__tfB1.shots.tree >= 3 && (window as any).__tfB1.shots.ground >= 2, null, { timeout: 15_000 });
  const s = await page.evaluate(() => ({ ...(window as any).__tfB1.shots }));
  console.log('C-B2a e2e', s, setup, await page.evaluate(() => { const p = (window as any).__tf.state.player.position; return [p.x, p.z]; }));
  expect(s.flown).toBeGreaterThanOrEqual(6);
  expect(s.tree).toBeGreaterThanOrEqual(3);
  expect(s.ground).toBeGreaterThanOrEqual(2);
  await browser.close();
});
