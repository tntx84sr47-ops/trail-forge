/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect, type Page } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * CREATURE-SHADOWS in the real client (family world v1, the lake beach by camp): a touched wolf, a touched boar and a
 * touched raven a few metres up. With the layer on, each has a soft shadow (the raven a faint one); at a low morning sun the shadows
 * stretch away from the sun. `?cshadow=0` = the old look for the before shot. HUD hidden, free camera, SwiftShader,
 * 956x440 (not an iPhone). Shots: docs/shots/creature-shadows-{before,after,morning}-956x440.png.
 */
async function stage(page: Page, timeOfDay: number) {
  return page.evaluate(async (tod) => {
    const tf = (window as any).__tf;
    const w = window as any;
    document.getElementById('tutSkip')?.click();
    document.body.classList.add('tf-cutscene');
    w.__csTod = tod;
    w.__csTick ??= setInterval(() => { tf.state.quests.scenes.length = 0; if (tf.state.story) tf.state.story.card = null; tf.state.weather = 'clear'; tf.state.timeOfDay = w.__csTod; }, 50);
    const hide = () => {
      const keep = new Set<Element>();
      for (const c of document.querySelectorAll('canvas')) { if ((c as HTMLCanvasElement).width < 400) continue; let e: Element | null = c; while (e) { keep.add(e); e = e.parentElement; } }
      for (const e of document.querySelectorAll('body *')) if (!keep.has(e)) (e as HTMLElement).style.visibility = 'hidden';
    };
    hide();
    const st = tf.state, L = st.lake, wl = tf.game.waterLevel;
    st.player.mounted = false;
    for (const h of st.horses) h.mounted = false;
    const edgeR = (a: number, above: number) => { for (let r = 20; r < 260; r += 0.1) { const y = tf.heightAt(L.x + Math.sin(a) * r, L.z + Math.cos(a) * r); if (y > wl + above) return r; } return null; };
    let a0 = 0, best = 1e9;
    for (let a = 0; a < Math.PI * 2; a += 0.05) { const r = edgeR(a, 0.35); if (!r) continue; const d = Math.hypot(L.x + Math.sin(a) * r - st.camp.x, L.z + Math.cos(a) * r - st.camp.z); if (d < best) { best = d; a0 = a; } }
    const rs = (edgeR(a0, 0.5) ?? 60) + 4;
    const along = a0 + Math.PI / 2, ax = Math.sin(along), az = Math.cos(along);
    const at = (r: number, side: number) => ({ x: L.x + Math.sin(a0) * r + ax * side, z: L.z + Math.cos(a0) * r + az * side });
    const p = st.player.position, hp = at(rs + 24, 0);
    p.x = hp.x; p.z = hp.z; p.y = tf.heightAt(p.x, p.z) + 0.5;
    st.combat ??= { mobs: [], rest: {}, rng: 1, seq: 1, spawnT: 0 };
    st.combat.bosses = [];
    const mk = (uid: string, id: string, q: { x: number; z: number }, up = 0) => ({ uid, id, x: q.x, y: tf.heightAt(q.x, q.z) + up, z: q.z, yaw: along, mode: 'idle', t: 0, bar: 50, barMax: 50, target: null, home: { x: q.x, z: q.z } });
    const pack = [mk('e2e-cs-wolf', 'touched_wolf', at(rs, -1.6)), mk('e2e-cs-boar', 'touched_boar', at(rs + 0.5, 1.6)), mk('e2e-cs-raven', 'touched_raven', at(rs - 1, 0.2), 3)];
    clearInterval(w.__csPin);
    w.__csPin = setInterval(() => { st.combat.mobs = pack; for (const m of pack) m.mode = 'idle'; }, 50);
    const c = at(rs, 0), cy = tf.heightAt(c.x, c.z);
    tf.camAt([c.x + Math.sin(a0) * 5.5 + ax * 1.5, cy + 3.2, c.z + Math.cos(a0) * 5.5 + az * 1.5], [c.x, cy + 0.4, c.z]);
    await new Promise((r) => setTimeout(r, 2500));
    hide();
    const S = w.__tfB1.cshadow;
    const wolf = st.combat.mobs[0];
    return { dbg: S.dbg, wolf: [wolf.x, wolf.y, wolf.z].map((v: number) => Math.round(v * 100) / 100), gy: Math.round(tf.heightAt(wolf.x, wolf.z) * 100) / 100, drawn: S.drawn, mob: S.mob, air: S.air, off: S.off, sunK: S.sunK, last: S.last };
  }, timeOfDay);
}

test('creatures stand on the ground: before / after at noon, long shadows in the morning', async () => {
  test.setTimeout(300_000);
  {
    const { browser, page } = await launch({ width: 956, height: 440 }, '?jac=0&cshadow=0');
    const before = await stage(page, 0.42);
    await page.screenshot({ path: 'docs/shots/creature-shadows-before-956x440.png' });
    console.log('CS before', JSON.stringify(before));
    expect(before.off).toBe(true);
    expect(before.drawn).toBe(0);
    await browser.close();
  }
  const { browser, page } = await launch({ width: 956, height: 440 }, '?jac=0');
  const after = await stage(page, 0.42);
  await page.screenshot({ path: 'docs/shots/creature-shadows-after-956x440.png' });
  console.log('CS after', JSON.stringify(after));
  expect(after.off).toBe(false);
  expect(after.drawn).toBeGreaterThanOrEqual(2);
  const morning = await stage(page, 0.29);
  await page.screenshot({ path: 'docs/shots/creature-shadows-morning-956x440.png' });
  console.log('CS morning', JSON.stringify(morning));
  expect(morning.drawn).toBeGreaterThanOrEqual(2);
  await browser.close();
});
