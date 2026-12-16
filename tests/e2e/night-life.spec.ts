/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * NIGHT-LIFE (COMBAT) in the real client (family world v1, the lake beach by camp, night): frogs' eyes shine green-gold
 * along the water's edge and a frog dives with a splash when the hero walks up; moths circle the camp light and the
 * hero's lantern; no spider sparkles inside the camp light. HUD hidden, free camera. SwiftShader, 956x440.
 * Shots: docs/shots/night-life-shore-956x440.png, night-life-camp-956x440.png.
 */
test('frogs at the water edge dive as you come; moths round the lights; a quiet camp', async () => {
  test.setTimeout(300_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?jac=0');
  const shore = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    const w = window as any;
    document.getElementById('tutSkip')?.click();
    document.body.classList.add('tf-cutscene');
    setInterval(() => { tf.state.quests.scenes.length = 0; if (tf.state.story) tf.state.story.card = null; tf.state.weather = 'clear'; tf.state.timeOfDay = w.__nlTod ?? 0.93; }, 50);
    const keep = new Set<Element>();
    for (const c of document.querySelectorAll('canvas')) { if ((c as HTMLCanvasElement).width < 400) continue; let e: Element | null = c; while (e) { keep.add(e); e = e.parentElement; } }
    for (const e of document.querySelectorAll('body *')) if (!keep.has(e)) (e as HTMLElement).style.visibility = 'hidden';
    const st = tf.state, L = st.lake, wl = tf.game.waterLevel;
    st.player.mounted = false;
    for (const h of st.horses) h.mounted = false;
    st.combat ??= { mobs: [], rest: {}, rng: 1, seq: 1, spawnT: 0 };
    st.combat.mobs = [];
    st.combat.bosses = [];
    const edgeR = (a: number, above: number) => { for (let r = 20; r < 260; r += 0.1) { const y = tf.heightAt(L.x + Math.sin(a) * r, L.z + Math.cos(a) * r); if (y > wl + above) return r; } return null; };
    let a0 = 0, best = 1e9;
    for (let a = 0; a < Math.PI * 2; a += 0.05) { const r = edgeR(a, 0.35); if (!r) continue; const d = Math.hypot(L.x + Math.sin(a) * r - st.camp.x, L.z + Math.cos(a) * r - st.camp.z); if (d < best) { best = d; a0 = a; } }
    const re = edgeR(a0, 0) ?? 60;
    const at = (r: number) => ({ x: L.x + Math.sin(a0) * r, z: L.z + Math.cos(a0) * r });
    w.__nl = { at, re, a0 };
    const p = st.player.position;
    const hp = at(re + 7); p.x = hp.x; p.z = hp.z; p.y = tf.heightAt(p.x, p.z) + 0.3;
    await new Promise((r) => setTimeout(r, 1500));
    const f0 = w.__tfB1.nightLife.near[0] ?? [at(re).x, at(re).z];
    const e = at(re + 9);
    const side = { x: Math.cos(a0) * 3, z: -Math.sin(a0) * 3 };
    tf.camAt([e.x + side.x, tf.heightAt(e.x, e.z) + 1.4, e.z + side.z], [f0[0], wl + 0.1, f0[1]]);
    await new Promise((r) => setTimeout(r, 2000));
    const N = w.__tfB1.nightLife;
    let frogs = 0, moths = 0;
    for (let i = 0; i < 20; i++) { frogs = Math.max(frogs, N.frogs); moths = Math.max(moths, N.moths); await new Promise((r) => setTimeout(r, 100)); }
    const scr = N.near.map((q: number[]) => tf.screenOf(q[0], wl + 0.05, q[1]));
    return { frogs, moths, spots: N.spots, near: N.near.slice(), dives: N.dives, lights: N.lights, wl, scr };
  });
  console.log('NL shore', JSON.stringify(shore));
  await page.screenshot({ path: 'docs/shots/night-life-shore-956x440.png' });
  expect(shore.spots).toBeGreaterThan(0);
  expect(shore.frogs).toBeGreaterThan(0);
  expect(shore.moths).toBeGreaterThanOrEqual(2); // the hero's lantern
  // walk up to the nearest frog: it dives with a splash
  const dive = await page.evaluate(async () => {
    const w = window as any, tf = w.__tf, N = w.__tfB1.nightLife, p = tf.state.player.position;
    const d0 = N.dives, f = N.near[0];
    p.x = f[0] + 0.5; p.z = f[1] + 0.5; p.y = tf.heightAt(p.x, p.z) + 0.3;
    await new Promise((r) => setTimeout(r, 1500));
    return { dives: N.dives - d0 };
  });
  console.log('NL dive', JSON.stringify(dive));
  expect(dive.dives).toBeGreaterThan(0);
  // the camp: moths round its light, no spider sparkles inside it
  const camp = await page.evaluate(async () => {
    const w = window as any, tf = w.__tf, st = tf.state, p = st.player.position, c = st.camp;
    p.x = c.x + 1.5; p.z = c.z + 1.5; p.y = tf.heightAt(p.x, p.z) + 0.3;
    tf.camAt([c.x - 3.5, tf.heightAt(c.x - 3.5, c.z - 3.5) + 1.2, c.z - 3.5], [c.x, tf.heightAt(c.x, c.z) + 2.3, c.z]);
    await new Promise((r) => setTimeout(r, 2500));
    const E = w.__tfB1.eyeshine, N = w.__tfB1.nightLife;
    let moths = 0, inside = 0;
    for (let i = 0; i < 20; i++) {
      moths = Math.max(moths, N.moths);
      for (const q of E.at) if (Math.hypot(q[0] - c.x, q[2] - c.z) < 9 * 0.85) inside++;
      await new Promise((r) => setTimeout(r, 100));
    }
    return { moths, inside, scr: tf.screenOf(c.x, tf.heightAt(c.x, c.z) + 1.4, c.z) };
  });
  console.log('NL camp', JSON.stringify(camp));
  await page.screenshot({ path: 'docs/shots/night-life-camp-956x440.png' });
  expect(camp.moths).toBeGreaterThanOrEqual(5); // the camp light's 4 + the hero's lantern
  expect(camp.inside).toBe(0);
  // by day: no moths, no frog eyes
  const day = await page.evaluate(async () => {
    const w = window as any, tf = w.__tf;
    w.__nlTod = 0.45;
    tf.state.timeOfDay = 0.45;
    await new Promise((r) => setTimeout(r, 1500));
    return { moths: w.__tfB1.nightLife.moths };
  });
  expect(day.moths).toBe(0);
  await browser.close();
});
