/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * BEAST-BREATH in the real client (family world v1, the lake beach by camp, noon): a touched wolf standing on the warm
 * sand breathes no steam; walked out of the lake it shakes itself off once and drips; with the snowline pinned below
 * the beach (cold) it breathes white puffs from its muzzle. HUD hidden, free camera. SwiftShader, 956x440 (not an iPhone).
 * Shot: docs/shots/beast-breath-cold-956x440.png.
 */
test('no breath in the warm; one shake and drips after the lake; steam puffs in the cold', async () => {
  test.setTimeout(300_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?jac=0');
  const setup = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    const w = window as any;
    document.getElementById('tutSkip')?.click();
    document.body.classList.add('tf-cutscene');
    setInterval(() => { tf.state.quests.scenes.length = 0; if (tf.state.story) tf.state.story.card = null; tf.state.weather = 'clear'; tf.state.timeOfDay = 0.42; }, 50);
    w.__bbHide = () => {
      const keep = new Set<Element>();
      for (const c of document.querySelectorAll('canvas')) { if ((c as HTMLCanvasElement).width < 400) continue; let e: Element | null = c; while (e) { keep.add(e); e = e.parentElement; } }
      for (const e of document.querySelectorAll('body *')) if (!keep.has(e)) (e as HTMLElement).style.visibility = 'hidden';
    };
    w.__bbHide();
    const st = tf.state, L = st.lake, wl = tf.game.waterLevel;
    st.player.mounted = false;
    for (const h of st.horses) h.mounted = false;
    const edgeR = (a: number, above: number) => { for (let r = 20; r < 260; r += 0.1) { const y = tf.heightAt(L.x + Math.sin(a) * r, L.z + Math.cos(a) * r); if (y > wl + above) return r; } return null; };
    let a0 = 0, best = 1e9;
    for (let a = 0; a < Math.PI * 2; a += 0.05) { const r = edgeR(a, 0.35); if (!r) continue; const d = Math.hypot(L.x + Math.sin(a) * r - st.camp.x, L.z + Math.cos(a) * r - st.camp.z); if (d < best) { best = d; a0 = a; } }
    const re = edgeR(a0, 0) ?? 60, rs = (edgeR(a0, 0.5) ?? re) + 3;
    const at = (r: number) => ({ x: L.x + Math.sin(a0) * r, z: L.z + Math.cos(a0) * r });
    const p = st.player.position; // the hero up the beach
    const hp = at(rs + 22); p.x = hp.x; p.z = hp.z; p.y = tf.heightAt(p.x, p.z) + 0.5;
    st.combat ??= { mobs: [], rest: {}, rng: 1, seq: 1, spawnT: 0 };
    st.combat.bosses = [];
    w.__bb = { a0, re, rs, at };
    const s = at(rs);
    const m: any = { uid: 'e2e-bb-wolf', id: 'touched_wolf', x: s.x, y: tf.heightAt(s.x, s.z), z: s.z, yaw: a0 + Math.PI / 2, mode: 'idle', t: 0, bar: 50, barMax: 50, target: null, home: { x: s.x, z: s.z } };
    st.combat.mobs = [m];
    w.__bbWolf = m;
    w.__bbPin = setInterval(() => { const mm = w.__bbWolf; if (!st.combat.mobs.includes(mm)) st.combat.mobs = [mm]; mm.mode = 'idle'; }, 50);
    const look = () => { const my = tf.heightAt(m.x, m.z), side = a0; tf.camAt([m.x + Math.sin(side) * 3.2 + Math.sin(a0 + Math.PI / 2) * 1.2, my + 1.3, m.z + Math.cos(side) * 3.2 + Math.cos(a0 + Math.PI / 2) * 1.2], [m.x, my + 0.55, m.z]); };
    w.__bbLook = look;
    look();
    await new Promise((res) => setTimeout(res, 1500));
    const B = w.__tfB1.breath;
    const p0 = B.puffs;
    await new Promise((res) => setTimeout(res, 5000));
    return { warmPuffs: B.puffs - p0, cold: B.cold, line: w.__tfSnow?.u.x, sandY: tf.heightAt(s.x, s.z) };
  });
  console.log('BB warm', JSON.stringify(setup));
  expect(setup.warmPuffs).toBe(0);
  expect(setup.cold).toBeLessThan(0.45);

  // out of the lake: walk the wolf from knee-deep water up onto the sand
  const wet = await page.evaluate(async () => {
    const w = window as any, tf = w.__tf, B = w.__tfB1.breath, bb = w.__bb, m = w.__bbWolf;
    const s0 = B.shakes, d0 = B.drips;
    const from = bb.at(bb.re - 3), to = bb.at(bb.rs);
    for (let i = 0; i <= 30; i++) {
      const k = i < 10 ? 0 : (i - 10) / 20;
      m.x = from.x + (to.x - from.x) * k; m.z = from.z + (to.z - from.z) * k; m.y = tf.heightAt(m.x, m.z); m.yaw = bb.a0 + Math.PI;
      await new Promise((res) => setTimeout(res, 80));
    }
    w.__bbLook();
    await new Promise((res) => setTimeout(res, 4000));
    return { shakes: B.shakes - s0, drips: B.drips - d0, waterY: tf.heightAt(from.x, from.z), wl: tf.game.waterLevel };
  });
  console.log('BB wet', JSON.stringify(wet));
  expect(wet.waterY).toBeLessThan(wet.wl - 0.15);
  expect(wet.shakes).toBe(1);
  expect(wet.drips).toBeGreaterThan(2);

  // cold: pin the snowline below the beach; the same wolf breathes steam
  const cold = await page.evaluate(async () => {
    const w = window as any, tf = w.__tf, B = w.__tfB1.breath, m = w.__bbWolf, bb = w.__bb;
    m.yaw = bb.a0 + Math.PI / 2;
    w.__tfSnow.force(tf.heightAt(m.x, m.z) - 60);
    w.__bbLook();
    w.__bbHide();
    const p0 = B.puffs;
    // at rest a breath every ~3.4 s of game time; SwiftShader frames are slow (and clamped), so poll up to 20 s for the first
    for (let i = 0; i < 200 && B.puffs === p0; i++) await new Promise((res) => setTimeout(res, 100));
    return { puffs: B.puffs - p0, cold: B.cold, last: B.last, from: B.from };
  });
  // shoot just after a breath: wait for the next puff
  await page.evaluate(async () => { const B = (window as any).__tfB1.breath, p = B.puffs; for (let i = 0; i < 80 && B.puffs === p; i++) await new Promise((r) => setTimeout(r, 50)); await new Promise((r) => setTimeout(r, 250)); });
  await page.screenshot({ path: 'docs/shots/beast-breath-cold-956x440.png' });
  console.log('BB cold', JSON.stringify(cold));
  expect(cold.cold).toBeGreaterThanOrEqual(0.45);
  expect(cold.puffs).toBeGreaterThan(0);
  expect(cold.from).toBe('mouth'); // at the model's own mouth socket
  await browser.close();
});
