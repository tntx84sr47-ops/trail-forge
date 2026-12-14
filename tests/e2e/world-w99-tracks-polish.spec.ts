/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD W99 TRACKS-POLISH in the real client (family world v1): a rabbit hops along the lake beach and its hind prints land
 * in pairs side by side (free camera, HUD hidden: docs/shots/world-w99-rabbit-hops-956x440.png); the hero steps onto the
 * trail at once and the chip reads «🐇 Rabbit tracks · fresh» / «Следы зайца · свежие» (HUD on:
 * docs/shots/world-w99-fresh-chip-956x440.png). SwiftShader, 956x440 (not an iPhone).
 */
test('a rabbit hops in pairs and its trail reads «fresh»', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?jac=0');
  const r = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    const w = window as any;
    document.getElementById('tutSkip')?.click();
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
    hero(P(a0 - 0.12, 0.6)); // waits along the beach, off the trail
    const deer = { id: 'e2e-w99-rabbit', kind: 'rabbit', x: 0, y: 0, z: 0, yaw: 0, anim: 'walk', fear: 0 };
    st.animals.push(deer);
    const put = (a: number) => { const q = P(a, 0.6); deer.x = q.x; deer.z = q.z; deer.y = tf.heightAt(q.x, q.z); deer.anim = 'walk'; deer.fear = 0; };
    put(a0);
    await new Promise((res) => setTimeout(res, 400));
    const before = document.getElementById('tf-tracks-chip')?.hidden ?? true;
    let k = 0;
    await new Promise<void>((done) => { const id = setInterval(() => { put(a0 + k * 0.003); if (++k >= 60) { clearInterval(id); done(); } }, 100); });
    return { before, animal: w.__tfTracks.animal, a0 };
  });
  // the paired hind prints, seen from above the beach (HUD hidden for this shot only)
  await page.evaluate(({ a0 }) => {
    const tf = (window as any).__tf;
    const st = tf.state, L = st.lake, wl = tf.game.waterLevel;
    const edgeR = (a: number, above: number) => { for (let r = 20; r < 220; r += 0.1) { const y = tf.heightAt(L.x + Math.sin(a) * r, L.z + Math.cos(a) * r); if (y > wl + above) return r; } return null; };
    const aM = a0 + 50 * 0.003, rM = edgeR(aM, 0.6) ?? 60;
    const mx = L.x + Math.sin(aM) * rM, mz = L.z + Math.cos(aM) * rM, my = tf.heightAt(mx, mz);
    const s = document.createElement('style'); s.id = 'w99hide'; s.textContent = '#hud,#ui-root,.toast,[class*="story"],#tf-tracks-chip{visibility:hidden!important}'; document.head.append(s);
    tf.camAt([mx + Math.sin(aM) * 2.2, my + 2.4, mz + Math.cos(aM) * 2.2], [mx, my, mz]);
  }, r);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/shots/world-w99-rabbit-hops-956x440.png' });
  await page.evaluate(({ a0 }) => {
    const tf = (window as any).__tf;
    const st = tf.state, L = st.lake, wl = tf.game.waterLevel;
    document.getElementById('w99hide')?.remove();
    tf.camAt(null, null);
    const rab = st.animals.find((a: any) => a.id === 'e2e-w99-rabbit'); rab.x += 400; // hops on out of sight
    const edgeR = (a: number, above: number) => { for (let r = 20; r < 220; r += 0.1) { const y = tf.heightAt(L.x + Math.sin(a) * r, L.z + Math.cos(a) * r); if (y > wl + above) return r; } return null; };
    const a = a0 + 55 * 0.003, rr = edgeR(a, 0.6) ?? 60, p = st.player.position;
    p.x = L.x + Math.sin(a) * rr; p.z = L.z + Math.cos(a) * rr; p.y = tf.heightAt(p.x, p.z) + 0.5;
  }, r);
  await page.waitForFunction(() => { const c = document.getElementById('tf-tracks-chip'); return !!c && !c.hidden; }, null, { timeout: 15_000 });
  const chip = await page.evaluate(() => { const c = document.getElementById('tf-tracks-chip')!; return { sp: c.dataset.sp, fresh: c.dataset.fresh, text: c.textContent }; });
  await page.screenshot({ path: 'docs/shots/world-w99-fresh-chip-956x440.png' });
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const p = tf.state.player.position; p.x += 10; p.z += 10; p.y = tf.heightAt(p.x, p.z) + 0.5;
  });
  // the chip refreshes every 6th frame (slow SwiftShader frames): wait for it, do not sleep
  const off = await page.waitForFunction(() => document.getElementById('tf-tracks-chip')!.hidden, null, { timeout: 15_000 }).then(() => true, () => false);
  console.log('W99', JSON.stringify({ ...r, chip, off }));
  expect(r.before).toBe(true);
  expect(r.animal).toBeGreaterThan(20); // paired: two prints a hop
  expect(chip.sp).toBe('rabbit');
  expect(chip.fresh).toBe('1');
  expect(chip.text).toMatch(/Следы зайца · свежие|Rabbit tracks · fresh/);
  expect(off).toBe(true);
  await browser.close();
});
