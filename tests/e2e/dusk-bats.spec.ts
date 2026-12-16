/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * DUSK-BATS (COMBAT) in the real client (family world v1, the lake shore by camp): just after sunset bats hunt over the
 * water and round the lights; a few at night; none by day or in rain. HUD hidden, free camera looking up at them.
 * SwiftShader, 956x440. Shot: docs/shots/dusk-bats-956x440.png.
 */
test('bats hunt at dusk over the water and round the lights', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?jac=0');
  const dusk = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    const w = window as any;
    document.getElementById('tutSkip')?.click();
    document.body.classList.add('tf-cutscene');
    w.__dbTod = 0.785;
    w.__dbWx = 'clear';
    setInterval(() => { tf.state.quests.scenes.length = 0; if (tf.state.story) tf.state.story.card = null; tf.state.weather = w.__dbWx; tf.state.timeOfDay = w.__dbTod; }, 50);
    const keep = new Set<Element>();
    for (const c of document.querySelectorAll('canvas')) { if ((c as HTMLCanvasElement).width < 400) continue; let e: Element | null = c; while (e) { keep.add(e); e = e.parentElement; } }
    for (const e of document.querySelectorAll('body *')) if (!keep.has(e)) (e as HTMLElement).style.visibility = 'hidden';
    const st = tf.state, L = st.lake, wl = tf.game.waterLevel;
    st.player.mounted = false;
    for (const h of st.horses) h.mounted = false;
    const edgeR = (a: number) => { for (let r = 20; r < 260; r += 0.1) { if (tf.heightAt(L.x + Math.sin(a) * r, L.z + Math.cos(a) * r) > wl + 0.35) return r; } return null; };
    let a0 = 0, best = 1e9;
    for (let a = 0; a < Math.PI * 2; a += 0.05) { const r = edgeR(a); if (!r) continue; const d = Math.hypot(L.x + Math.sin(a) * r - st.camp.x, L.z + Math.cos(a) * r - st.camp.z); if (d < best) { best = d; a0 = a; } }
    const re = edgeR(a0) ?? 60;
    const at = (r: number) => ({ x: L.x + Math.sin(a0) * r, z: L.z + Math.cos(a0) * r });
    const p = st.player.position;
    const hp = at(re + 2); p.x = hp.x; p.z = hp.z; p.y = tf.heightAt(p.x, p.z) + 0.3;
    await new Promise((r) => setTimeout(r, 2500));
    const B = w.__tfB1.bats;
    for (let i = 0; i < 100 && !B.at.length; i++) await new Promise((r) => setTimeout(r, 50));
    const b0 = B.at[0] ? B.at[0].slice() : null;
    // look up at the first bat from 7 m away and well below it: bats are seen against the sky
    const e = at(re + 8);
    if (b0) { const dx = b0[0] - e.x, dz = b0[2] - e.z, d = Math.hypot(dx, dz) || 1, k = Math.max(0, d - 7) / d; tf.camAt([e.x + dx * k, tf.heightAt(e.x, e.z) + 0.8, e.z + dz * k], [b0[0], b0[1] + 0.5, b0[2]]); }
    let n = 0;
    for (let i = 0; i < 10; i++) { n = Math.max(n, B.n); await new Promise((r) => setTimeout(r, 100)); }
    // they move
    const a = JSON.stringify(B.at);
    await new Promise((r) => setTimeout(r, 300));
    return { n, act: B.act, haunts: B.haunts, moved: a !== JSON.stringify(B.at), b0 };
  });
  console.log('DB dusk', JSON.stringify(dusk));
  await page.screenshot({ path: 'docs/shots/dusk-bats-956x440.png' });
  // close-ups from almost under a bat (its wings' outline against the sky), re-aimed before each frame
  for (let i = 0; i < 4; i++) {
    await page.evaluate(() => { const w = window as any, tf = w.__tf, b = w.__tfB1.bats.at[0]; if (b) tf.camAt([b[0] - 2.2, b[1] - 3.4, b[2] - 1.2], [b[0], b[1], b[2]]); });
    await page.screenshot({ path: `test-results/dusk-bats-close-${i}.png` });
    await page.waitForTimeout(90);
  }
  expect(dusk.act).toBe(1);
  expect(dusk.haunts).toBeGreaterThanOrEqual(2);
  expect(dusk.n).toBeGreaterThanOrEqual(4);
  expect(dusk.moved).toBe(true);
  expect(dusk.b0).not.toBeNull();
  const later = await page.evaluate(async () => {
    const w = window as any, B = w.__tfB1.bats;
    const read = async (tod: number, wx: string) => { w.__dbTod = tod; w.__dbWx = wx; await new Promise((r) => setTimeout(r, 1200)); return { n: B.n, act: B.act }; };
    return { night: await read(0.95, 'clear'), rain: await read(0.785, 'rain'), day: await read(0.45, 'clear') };
  });
  console.log('DB later', JSON.stringify(later));
  expect(later.night.n).toBeGreaterThan(0);
  expect(later.night.n).toBeLessThan(dusk.n);
  expect(later.rain.n).toBe(0);
  expect(later.day.n).toBe(0);
  await browser.close();
});
