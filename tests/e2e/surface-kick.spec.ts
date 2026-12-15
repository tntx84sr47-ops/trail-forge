/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * SURFACE-KICK in the real client (family world v1, the lake beach by camp): heavy kicks through the real ground read —
 * in the lake they splash (spray + a ring), on dry sand they smoke (dust + grit), in the rain the same sand throws mud
 * clods and no dust, under a pinned snowline they puff white powder. A touched wolf running across the sand kicks up
 * small puffs on its own. HUD hidden, free camera. SwiftShader, 956x440 (not an iPhone).
 * Shots (named ground-kick: .gitignore drops *face*.png): docs/shots/ground-kick-water-sand-956x440.png, ground-kick-snow-956x440.png.
 */
test('kicks splash in water, smoke on dry sand, throw clods in rain, puff powder in snow; a running wolf kicks too', async () => {
  test.setTimeout(300_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?jac=0');
  const setup = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    const w = window as any;
    document.getElementById('tutSkip')?.click();
    document.body.classList.add('tf-cutscene');
    w.__skWeather = 'clear';
    setInterval(() => { tf.state.quests.scenes.length = 0; if (tf.state.story) tf.state.story.card = null; tf.state.weather = w.__skWeather; tf.state.timeOfDay = 0.42; }, 50);
    w.__skHide = () => {
      const keep = new Set<Element>();
      for (const c of document.querySelectorAll('canvas')) { if ((c as HTMLCanvasElement).width < 400) continue; let e: Element | null = c; while (e) { keep.add(e); e = e.parentElement; } }
      for (const e of document.querySelectorAll('body *')) if (!keep.has(e)) (e as HTMLElement).style.visibility = 'hidden';
    };
    w.__skHide();
    const st = tf.state, L = st.lake, wl = tf.game.waterLevel;
    st.player.mounted = false;
    for (const h of st.horses) h.mounted = false;
    const edgeR = (a: number, above: number) => { for (let r = 20; r < 260; r += 0.1) { const y = tf.heightAt(L.x + Math.sin(a) * r, L.z + Math.cos(a) * r); if (y > wl + above) return r; } return null; };
    let a0 = 0, best = 1e9;
    for (let a = 0; a < Math.PI * 2; a += 0.05) { const r = edgeR(a, 0.35); if (!r) continue; const d = Math.hypot(L.x + Math.sin(a) * r - st.camp.x, L.z + Math.cos(a) * r - st.camp.z); if (d < best) { best = d; a0 = a; } }
    const re = edgeR(a0, 0) ?? 60;
    const at = (r: number, side = 0) => { const along = a0 + Math.PI / 2; return { x: L.x + Math.sin(a0) * r + Math.sin(along) * side, z: L.z + Math.cos(a0) * r + Math.cos(along) * side }; };
    const water = at(re - 3, -2), sand = at((edgeR(a0, 0.5) ?? re) + 3, 2);
    const p = st.player.position; // the hero up the beach, out of the shot
    const hp = at(re + 25); p.x = hp.x; p.z = hp.z; p.y = tf.heightAt(p.x, p.z) + 0.5;
    st.combat ??= { mobs: [], rest: {}, rng: 1, seq: 1, spawnT: 0 };
    st.combat.bosses = [];
    st.combat.mobs = [];
    w.__sk = { water, sand, a0, re, out: a0 };
    await new Promise((res) => setTimeout(res, 1500)); // let the first frames after the load settle
    const K = w.__tfB1.kick;
    return { qa: typeof K.qa, wl, waterY: tf.heightAt(water.x, water.z), sandY: tf.heightAt(sand.x, sand.z) };
  });
  console.log('SK setup', JSON.stringify(setup));
  expect(setup.qa).toBe('function');
  expect(setup.waterY).toBeLessThan(setup.wl);
  expect(setup.sandY).toBeGreaterThan(setup.wl);

  // water + dry sand side by side, kicked again and again while the camera looks
  const dry = await page.evaluate(async () => {
    const w = window as any, tf = w.__tf, K = w.__tfB1.kick, sk = w.__sk;
    const g0 = { ...K.grounds }, p0 = { ...K.parts };
    const out: string[] = [];
    out.push(K.qa(sk.water.x, sk.water.z, 'strike', 12), K.qa(sk.sand.x, sk.sand.z, 'strike', 12));
    w.__skKick = setInterval(() => { K.qa(sk.water.x, sk.water.z, 'strike', 12); K.qa(sk.sand.x, sk.sand.z, 'strike', 12); }, 220);
    const mx = (sk.water.x + sk.sand.x) / 2, mz = (sk.water.z + sk.sand.z) / 2, my = tf.heightAt(sk.sand.x, sk.sand.z);
    const along = sk.a0 + Math.PI / 2;
    tf.camAt([mx + Math.sin(along) * 9 + Math.sin(sk.a0) * 3, my + 3.2, mz + Math.cos(along) * 9 + Math.cos(sk.a0) * 3], [mx, my + 0.4, mz]);
    w.__skHide();
    await new Promise((res) => setTimeout(res, 900));
    const d = (a: any, b: any) => Object.fromEntries(Object.keys(a).map((k) => [k, a[k] - (b[k] ?? 0)]));
    return { first: out, grounds: d(K.grounds, g0), parts: d(K.parts, p0) };
  });
  await page.screenshot({ path: 'docs/shots/ground-kick-water-sand-956x440.png' });
  await page.evaluate(() => clearInterval((window as any).__skKick));
  console.log('SK dry', JSON.stringify(dry));
  expect(dry.first).toEqual(['water', 'sand']);
  expect(dry.parts.ring).toBeGreaterThan(0);
  expect(dry.parts.water).toBeGreaterThan(0);
  expect(dry.parts.dust).toBeGreaterThan(0);
  expect(dry.parts.snow ?? 0).toBe(0);

  // rain: the same beach sand throws mud clods and no dust
  const wet = await page.evaluate(async () => {
    const w = window as any, K = w.__tfB1.kick, sk = w.__sk;
    w.__skWeather = 'rain';
    await new Promise((res) => setTimeout(res, 200));
    const dust0 = K.parts.dust ?? 0, clod0 = K.parts.clod ?? 0;
    const g = K.qa(sk.sand.x, sk.sand.z, 'step', 9);
    w.__skWeather = 'clear';
    return { g, dust: (K.parts.dust ?? 0) - dust0, clod: (K.parts.clod ?? 0) - clod0 };
  });
  console.log('SK wet', JSON.stringify(wet));
  expect(wet).toMatchObject({ g: 'mud', dust: 0 });
  expect(wet.clod).toBeGreaterThan(0);

  // a touched wolf runs across the dry sand: its own footfalls kick small puffs
  const run = await page.evaluate(async () => {
    const w = window as any, tf = w.__tf, K = w.__tfB1.kick, sk = w.__sk, st = tf.state;
    await new Promise((res) => setTimeout(res, 300));
    const runs0 = K.runs;
    const along = sk.a0 + Math.PI / 2, ax = Math.sin(along), az = Math.cos(along);
    const x0 = sk.sand.x - ax * 8, z0 = sk.sand.z - az * 8;
    const m: any = { uid: 'e2e-sk-wolf', id: 'touched_wolf', x: x0, y: tf.heightAt(x0, z0), z: z0, yaw: along, mode: 'flee', t: 0, bar: 50, barMax: 50, target: null, home: { x: x0, z: z0 } };
    st.combat.mobs = [m];
    for (let i = 0; i < 40; i++) { // ~6 m/s along the beach
      m.x += ax * 0.3; m.z += az * 0.3; m.y = tf.heightAt(m.x, m.z); m.yaw = along; m.mode = 'flee';
      await new Promise((res) => setTimeout(res, 50));
    }
    st.combat.mobs = [];
    return { runs: K.runs - runs0, last: K.last };
  });
  console.log('SK run', JSON.stringify(run));
  expect(run.runs).toBeGreaterThan(0);

  // snow: pin the snowline below the beach, the same kicks puff white powder
  const snow = await page.evaluate(async () => {
    const w = window as any, tf = w.__tf, K = w.__tfB1.kick, sk = w.__sk;
    w.__tfSnow?.force(tf.heightAt(sk.sand.x, sk.sand.z) - 60);
    await new Promise((res) => setTimeout(res, 1500));
    const s0 = K.parts.snow ?? 0;
    const g = K.qa(sk.sand.x, sk.sand.z, 'strike', 12);
    w.__skKick = setInterval(() => K.qa(sk.sand.x, sk.sand.z, 'strike', 12), 220);
    const my = tf.heightAt(sk.sand.x, sk.sand.z), along = sk.a0 + Math.PI / 2;
    tf.camAt([sk.sand.x + Math.sin(along) * 6 + Math.sin(sk.a0) * 2, my + 2.6, sk.sand.z + Math.cos(along) * 6 + Math.cos(sk.a0) * 2], [sk.sand.x, my + 0.4, sk.sand.z]);
    w.__skHide();
    await new Promise((res) => setTimeout(res, 900));
    return { g, snow: (K.parts.snow ?? 0) - s0, forced: !!w.__tfSnow };
  });
  await page.screenshot({ path: 'docs/shots/ground-kick-snow-956x440.png' });
  console.log('SK snow', JSON.stringify(snow));
  expect(snow.forced).toBe(true);
  expect(snow.g).toBe('snow');
  expect(snow.snow).toBeGreaterThan(0);
  await browser.close();
});
