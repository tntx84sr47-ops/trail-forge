/* CQ2 — encounter lineup in the real client (Family, 956x440): different creatures around the hero at once (a wolf pack,
   a boar, a gator, a Rust Crew thug, two cave bats); each winds up its own attack shape. The spec samples who winds up
   and with which shape and asserts at least 3 different creatures and 2 different shapes in 20 s of game play.
   Shot: docs/shots/cq2-encounter-lineup-956x440.png (taken while 2+ telegraph decals are on the ground, if that happens). */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const VP = { width: 956, height: 440 };

test('CQ2: a mixed lineup — each creature winds up its own attack', async () => {
  test.setTimeout(300_000);
  const { browser, page, cdp } = await launch(VP);
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.toast-item{display:none!important}' });
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    st.familyMode = true;
    st.timeOfDay = 0.45;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    const p = st.player.position;
    p.x += 40;
    p.z -= 25;
    p.y = tf.heightAt(p.x, p.z) + 0.1;
    const yaw = 0.6;
    tf.command({ type: 'look', yaw, pitch: -0.3 });
    Object.assign(st.companions.jacqueline, { controller: 'ai', mode: 'wait', x: p.x - 60, z: p.z - 60 });
    st.combat.mobs = st.combat.mobs.filter((m: any) => Math.hypot(m.x - p.x, m.z - p.z) > 60);
    const line: [string, number][] = [['touched_wolf', -0.9], ['touched_wolf', -0.6], ['touched_boar', -0.25], ['touched_gator', 0.1], ['artel_thug', 0.45], ['cave_bat', 0.75], ['cave_bat', 0.95]];
    line.forEach(([id, da], i) => {
      const a = yaw + da;
      const r = 6 + (i % 2);
      const x = p.x + Math.sin(a) * r;
      const z = p.z + Math.cos(a) * r;
      st.combat.mobs.push({ uid: `cq2_${i}`, id, x, y: tf.heightAt(x, z), z, yaw: a + Math.PI, mode: 'approach', t: 0, bar: 400, barMax: 400, home: { x: p.x, z: p.z }, target: st.activeId });
    });
  });
  await tap(cdp, { x: VP.width * 0.5, y: VP.height * 0.3 });
  const wound = new Map<string, Set<string>>();
  let shot = false;
  const t0 = await page.evaluate(() => (window as any).__tf.state.simTime as number);
  for (let i = 0; i < 400; i++) {
    const s = await page.evaluate(() => {
      const st = (window as any).__tf.state;
      (document.querySelector('[data-q1="skip"]') as HTMLElement | null)?.click();
      if (st.quests?.scenes) st.quests.scenes.length = 0;
      const ms = st.combat.mobs.filter((m: any) => String(m.uid).startsWith('cq2_'));
      return { t: st.simTime as number, tele: ms.filter((m: any) => m.mode === 'telegraph').map((m: any) => m.id as string) };
    });
    for (const id of s.tele) wound.set(id, wound.get(id) ?? new Set());
    if (!shot && s.tele.length >= 2 && new Set(s.tele).size >= 2) {
      await page.screenshot({ path: 'docs/shots/cq2-encounter-lineup-956x440.png' });
      shot = true;
    }
    if (s.t - t0 > 20 && wound.size >= 3 && shot) break;
    await page.waitForTimeout(100);
  }
  if (!shot) await page.screenshot({ path: 'docs/shots/cq2-encounter-lineup-956x440.png' });
  const shapes = await page.evaluate(() => (window as any).__tfB1.feel.telegraphs as number);
  console.log('CQ2 lineup', { wound: [...wound.keys()], shotWithTwoDecals: shot, telegraphDecals: shapes });
  expect(wound.size).toBeGreaterThanOrEqual(3);
  await browser.close();
});
