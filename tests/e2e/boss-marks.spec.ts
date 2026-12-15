/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * BOSS-GROUND-MARKS in the real client (family world v1): four boss blows land on the meadow above the lake beach — the
 * White Elk's antler sweep (scuff arc) and stamp (hoof pits), Breakwood's charge (furrow), the Murk Guardian's slam
 * (crater) — and a bugle (a call) leaves nothing. Then, with the snowline pinned below the spot, the same blows tear
 * the snow instead. HUD hidden, free camera. SwiftShader, 956x440 (not an iPhone).
 * Shots: docs/shots/boss-marks-earth-956x440.png, boss-marks-snow-956x440.png.
 */
test('boss blows leave scuffs, pits, a furrow and a crater; a call leaves nothing; snow tears white', async () => {
  test.setTimeout(300_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?jac=0');
  await page.addStyleTag({ content: '#hud,#ui-root,.toast,[class*="story"],#tf-region-card,#pwaHint{visibility:hidden!important}' });
  const blows = async (snow: boolean) => page.evaluate(async (snow) => {
    const tf = (window as any).__tf;
    const w = window as any;
    document.getElementById('tutSkip')?.click();
    document.body.classList.add('tf-cutscene');
    // clean shot: hide every DOM layer but the 3D canvas
    const keep = new Set<Element>();
    for (const c of document.querySelectorAll('canvas')) { if ((c as HTMLCanvasElement).width < 400) continue; let e: Element | null = c; while (e) { keep.add(e); e = e.parentElement; } }
    for (const e of document.querySelectorAll('body *')) if (!keep.has(e)) (e as HTMLElement).style.visibility = 'hidden';
    w.__ctTick ??= setInterval(() => { tf.state.quests.scenes.length = 0; if (tf.state.story) tf.state.story.card = null; tf.state.weather = 'clear'; tf.state.timeOfDay = 0.42; }, 50);
    const st = tf.state, L = st.lake, wl = tf.game.waterLevel;
    st.player.mounted = false;
    for (const h of st.horses) h.mounted = false;
    const edgeR = (a: number, above: number) => { for (let r = 20; r < 260; r += 0.1) { const y = tf.heightAt(L.x + Math.sin(a) * r, L.z + Math.cos(a) * r); if (y > wl + above) return r; } return null; };
    let a0 = 0, best = 1e9;
    for (let a = 0; a < Math.PI * 2; a += 0.05) { const r = edgeR(a, 0.35); if (!r) continue; const d = Math.hypot(L.x + Math.sin(a) * r - st.camp.x, L.z + Math.cos(a) * r - st.camp.z); if (d < best) { best = d; a0 = a; } }
    const a1 = a0 + (snow ? -0.22 : 0.12);
    const rr = (edgeR(a1, 0.5) ?? 60) + 5; // on the open sand (grass blades would hide a mark)
    const cx = L.x + Math.sin(a1) * rr, cz = L.z + Math.cos(a1) * rr, cy = tf.heightAt(cx, cz);
    if (snow) w.__tfSnow?.force(cy - 60);
    const out = Math.atan2(Math.sin(a1), Math.cos(a1)); // away from the lake
    const along = out + Math.PI / 2;
    const ax = Math.sin(along), az = Math.cos(along);
    const p = st.player.position; // the hero up the meadow, out of the shot
    p.x = cx + Math.sin(out) * 30; p.z = cz + Math.cos(out) * 30; p.y = tf.heightAt(p.x, p.z) + 0.5;
    for (const e of document.querySelectorAll('body *')) if (!keep.has(e)) (e as HTMLElement).style.visibility = 'hidden'; // toasts made since
    st.combat ??= { mobs: [], rest: {}, rng: 1, seq: 1, spawnT: 0 };
    await new Promise((res) => setTimeout(res, 1500)); // let the first frames after the load settle
    const B = w.__tfB1.bossMarks;
    const laid0 = B.laid;
    const plan: [string, string, number][] = [
      ['boss_white_elk', 'antler_sweep', -8],
      ['boss_white_elk', 'stamp', -3],
      ['boss_breakwood', 'charge', 2],
      ['boss_murk_guardian', 'guardian_slam', 9],
      ['boss_white_elk', 'bugle', 15],
    ];
    let i = 0;
    for (const [id, cur, off] of plan) {
      // the blows go up the beach (away from the water), starting 2 m from its edge; slams land on the spot
      const yaw = out, back = cur === 'guardian_slam' || cur === 'bugle' ? 0 : 3;
      const x = cx + ax * off - Math.sin(out) * back, z = cz + az * off - Math.cos(out) * back;
      const b = { uid: `e2e-bm-${snow ? 's' : 'e'}-${i}`, id, x, y: tf.heightAt(x, z), z, yaw, mode: 'attack', t: 0, bar: 100, barMax: 100, phase: 1, next: i, cur, home: { x, z }, aim: { x, z, yaw }, hits: 0 };
      p.x = x + Math.sin(out) * 9; p.z = z + Math.cos(out) * 9; p.y = tf.heightAt(p.x, p.z) + 0.5; // a target in sight (a boss with nobody near stands down at once)
      st.combat.bosses = [b];
      await new Promise((res) => setTimeout(res, 350));
      st.combat.bosses = [];
      i++;
    }
    await new Promise((res) => setTimeout(res, 700));
    p.x = cx + Math.sin(out) * 30; p.z = cz + Math.cos(out) * 30; p.y = tf.heightAt(p.x, p.z) + 0.5;
    for (const e of document.querySelectorAll('body *')) if (!keep.has(e)) (e as HTMLElement).style.visibility = 'hidden'; // toasts made since
    tf.camAt([cx + Math.sin(out) * 10, cy + 8.5, cz + Math.cos(out) * 10], [cx + ax * 2 - Math.sin(out) * 2, cy, cz + az * 2 - Math.cos(out) * 2]);
    return { laid: B.laid - laid0, kinds: { ...B.kinds }, grounds: { ...B.grounds }, pieces: B.pieces, marks: B.marks };
  }, snow);
  const e = await blows(false);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/shots/boss-marks-earth-956x440.png' });
  console.log('BM earth', JSON.stringify(e));
  expect(e.laid).toBe(4); // the bugle leaves nothing
  expect(e.kinds).toMatchObject({ scuff: 1, pits: 1, furrow: 1, crater: 1 });
  expect(e.grounds.snow ?? 0).toBe(0);
  expect(e.pieces).toBeGreaterThan(60);
  const s = await blows(true);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/shots/boss-marks-snow-956x440.png' });
  console.log('BM snow', JSON.stringify(s));
  expect(s.laid).toBe(4);
  expect(s.grounds.snow).toBe(4);
  await browser.close();
});

/**
 * BOSS-GROUND-MARKS-2: ordinary mobs' blows on the sand — a touched boar's charge (short furrow), a Crew thug's
 * shield bash, a touched wolf's lunge (small scuffs; a shadow leaper flees the daylight, so it is not staged here), a murk mole popping up and the small Murk guardian's slam (small
 * craters) — and a touched raven's peck (a flyer) leaves nothing. Shot: docs/shots/mob-marks-956x440.png.
 */
test('mob blows leave small marks; a raven leaves none', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?jac=0');
  const r = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    const w = window as any;
    document.getElementById('tutSkip')?.click();
    document.body.classList.add('tf-cutscene');
    setInterval(() => { tf.state.quests.scenes.length = 0; if (tf.state.story) tf.state.story.card = null; tf.state.weather = 'clear'; tf.state.timeOfDay = 0.42; }, 50);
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
    const a1 = a0 + 0.12, rr = (edgeR(a1, 0.5) ?? 60) + 5;
    const cx = L.x + Math.sin(a1) * rr, cz = L.z + Math.cos(a1) * rr, cy = tf.heightAt(cx, cz);
    const out = a1, along = out + Math.PI / 2, ax = Math.sin(along), az = Math.cos(along);
    const p = st.player.position;
    st.combat ??= { mobs: [], rest: {}, rng: 1, seq: 1, spawnT: 0 };
    st.combat.bosses = [];
    await new Promise((res) => setTimeout(res, 1500));
    const B = w.__tfB1.bossMarks;
    const laid0 = B.laid, mob0 = B.mob;
    const plan: [string, number][] = [['touched_boar', -6], ['artel_thug', -3], ['touched_wolf', 0], ['murk_mole', 3], ['murk_guardian', 6], ['touched_raven', 9]];
    let i = 0;
    for (const [id, off] of plan) {
      const x = cx + ax * off - Math.sin(out) * 1.5, z = cz + az * off - Math.cos(out) * 1.5;
      p.x = x + Math.sin(out) * 6; p.z = z + Math.cos(out) * 6; p.y = tf.heightAt(p.x, p.z) + 0.5; // a target in sight
      const m: any = { uid: `e2e-mm-${i++}`, id, x, y: tf.heightAt(x, z), z, yaw: out, mode: 'telegraph', t: 0, bar: 50, barMax: 50, target: st.activeId ?? null, home: { x, z }, aim: { x, z, yaw: out } };
      st.combat.mobs = [m];
      await new Promise((res) => setTimeout(res, 250));
      Object.assign(m, { mode: 'attack', t: 0, x, z, aim: { x, z, yaw: out } });
      await new Promise((res) => setTimeout(res, 300));
      st.combat.mobs = [];
    }
    p.x = cx + Math.sin(out) * 30; p.z = cz + Math.cos(out) * 30; p.y = tf.heightAt(p.x, p.z) + 0.5;
    await new Promise((res) => setTimeout(res, 700));
    hide();
    tf.camAt([cx + Math.sin(out) * 6.5, cy + 5.5, cz + Math.cos(out) * 6.5], [cx + ax * 1.5 - Math.sin(out) * 1, cy, cz + az * 1.5 - Math.cos(out) * 1]);
    return { laid: B.laid - laid0, mob: B.mob - mob0, kinds: { ...B.kinds }, pieces: B.pieces };
  });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/shots/mob-marks-956x440.png' });
  console.log('MM', JSON.stringify(r));
  expect(r.laid).toBe(5); // the raven leaves nothing
  expect(r.mob).toBe(5);
  expect(r.pieces).toBeGreaterThan(40);
  await browser.close();
});
