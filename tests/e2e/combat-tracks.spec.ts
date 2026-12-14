/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * COMBAT-TRACKS in the real client (family world v1): the White Elk, a Crew thug and a touched wolf walk along the lake
 * beach and leave their own trails in the sand (big cloven slots, boot prints, paw prints) beside the wild animals'
 * kind; then the hero steps onto the Elk's trail and the «whose tracks?» chip names it. HUD hidden for the trail shot.
 * SwiftShader, 956x440 (not an iPhone). Shots: docs/shots/combat-tracks-beach-956x440.png, combat-tracks-chip-956x440.png.
 */
test('the White Elk, a Crew thug and a touched wolf leave their trails; the chip names the Elk', async () => {
  test.setTimeout(300_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?jac=0');
  await page.addStyleTag({ content: '.tf-e2e-hide #hud,.tf-e2e-hide #ui-root,.toast,[class*="story"],#tf-region-card,#pwaHint{visibility:hidden!important}' });
  const r = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    const w = window as any;
    document.getElementById('tutSkip')?.click();
    document.body.classList.add('tf-cutscene', 'tf-e2e-hide');
    setInterval(() => { tf.state.quests.scenes.length = 0; if (tf.state.story) tf.state.story.card = null; tf.state.weather = 'clear'; tf.state.timeOfDay = 0.4; }, 50);
    const st = tf.state, L = st.lake, wl = tf.game.waterLevel;
    st.player.mounted = false;
    for (const h of st.horses) h.mounted = false;
    const edgeR = (a: number, above: number) => { for (let r = 20; r < 220; r += 0.1) { const y = tf.heightAt(L.x + Math.sin(a) * r, L.z + Math.cos(a) * r); if (y > wl + above) return r; } return null; };
    let a0 = 0, best = 1e9;
    for (let a = 0; a < Math.PI * 2; a += 0.05) { const r = edgeR(a, 0.35); if (!r) continue; const d = Math.hypot(L.x + Math.sin(a) * r - st.camp.x, L.z + Math.cos(a) * r - st.camp.z); if (d < best) { best = d; a0 = a; } }
    const P = (a: number, above: number) => { const r = edgeR(a, above) ?? 60; return { x: L.x + Math.sin(a) * r, z: L.z + Math.cos(a) * r }; };
    const p = st.player.position;
    const hero = (q: { x: number; z: number }) => { p.x = q.x; p.z = q.z; p.y = tf.heightAt(q.x, q.z) + 0.5; };
    const rh = (edgeR(a0, 0.35) ?? 60) + 25;
    hero({ x: L.x + Math.sin(a0) * rh, z: L.z + Math.cos(a0) * rh }); // up the meadow, out of the shot
    st.combat ??= { mobs: [], rest: {}, rng: 1, seq: 1, spawnT: 0 };
    st.combat.bosses = [];
    st.combat.mobs = [];
    const yawAlong = (a: number) => Math.atan2(Math.cos(a), -Math.sin(a));
    const mk = (uid: string, id: string, boss: boolean) => {
      const o: any = { uid, id, x: 0, y: 0, z: 0, yaw: 0, mode: 'idle', t: 0, bar: 100, barMax: 100, target: null, home: { x: 0, z: 0 } };
      if (boss) Object.assign(o, { phase: 1, next: 0, cur: null, hits: 0 });
      return o;
    };
    const elk = mk('e2e-ct-elk', 'boss_white_elk', true), thug = mk('e2e-ct-thug', 'artel_thug', false), wolf = mk('e2e-ct-wolf', 'touched_wolf', false);
    const lanes: [any, number, number][] = [[elk, 0.4, 0], [thug, 0.6, 0.008], [wolf, 0.8, 0.016]];
    const put = (k: number) => {
      for (const [o, above, lag] of lanes) {
        const a = a0 + lag + k * 0.004, q = P(a, above);
        o.x = q.x; o.z = q.z; o.y = tf.heightAt(q.x, q.z); o.yaw = yawAlong(a); o.mode = 'idle'; o.t = 0; o.home = { x: q.x, z: q.z };
        if (o.id.startsWith('boss_')) { if (!st.combat.bosses.includes(o)) st.combat.bosses.push(o); } else if (!st.combat.mobs.includes(o)) st.combat.mobs.push(o);
      }
    };
    put(0);
    await new Promise((res) => setTimeout(res, 500));
    const n0 = w.__tfTracks.animal;
    let k = 0;
    await new Promise<void>((done) => { const id = setInterval(() => { put(k); if (++k >= 70) { clearInterval(id); done(); } }, 100); });
    const laid = w.__tfTracks.animal - n0;
    // the camera up the beach beside the middle of the trails, looking down at them (the three stand at the far end)
    const aM = a0 + 45 * 0.004, rM = edgeR(aM, 0.6) ?? 60;
    const mx = L.x + Math.sin(aM) * rM, mz = L.z + Math.cos(aM) * rM, my = tf.heightAt(mx, mz);
    tf.camAt([mx + Math.sin(aM) * 5.5, my + 4.6, mz + Math.cos(aM) * 5.5], [mx, my, mz]);
    return { laid, a0, aM, best: Math.round(best), mobs: st.combat.mobs.length, bosses: st.combat.bosses.length };
  });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: 'docs/shots/combat-tracks-beach-956x440.png' });
  console.log('CT', JSON.stringify({ ...r, s: await page.evaluate(() => (window as any).__tfTracks) }));
  expect(r.laid).toBeGreaterThan(20);
  // the three walk on out of sight; the hero steps onto the middle of the Elk's trail
  await page.evaluate(({ a0 }) => {
    const tf = (window as any).__tf;
    const st = tf.state, L = st.lake, wl = tf.game.waterLevel;
    st.combat.bosses.length = 0;
    st.combat.mobs.length = 0;
    document.body.classList.remove('tf-e2e-hide', 'tf-cutscene');
    const a = a0 + 30 * 0.004;
    let r = 60;
    for (let q = 20; q < 220; q += 0.1) { if (tf.heightAt(L.x + Math.sin(a) * q, L.z + Math.cos(a) * q) > wl + 0.4) { r = q; break; } }
    const p = st.player.position;
    p.x = L.x + Math.sin(a) * r; p.z = L.z + Math.cos(a) * r; p.y = tf.heightAt(p.x, p.z) + 0.5;
    st.player.yaw = Math.atan2(Math.cos(a), -Math.sin(a));
  }, r);
  await page.waitForFunction(() => { const c = document.getElementById('tf-tracks-chip'); return !!c && !c.hidden; }, null, { timeout: 20_000 });
  const chip = await page.evaluate(() => { const c = document.getElementById('tf-tracks-chip')!; return { sp: c.dataset.sp, text: c.textContent }; });
  await page.screenshot({ path: 'docs/shots/combat-tracks-chip-956x440.png' });
  console.log('CT chip', JSON.stringify(chip));
  expect(chip.sp).toBe('white_elk');
  expect(chip.text).toMatch(/Следы Белого оленя|White Elk tracks/);
  await browser.close();
});
