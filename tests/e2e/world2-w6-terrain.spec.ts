import { test, expect, type Page } from '@playwright/test';
import { launch } from './helpers/touch';
import path from 'node:path';

/**
 * T-36 W6 — the v2 terrain is one graded mesh that follows the camera (client/src/render/world2/terrain-stream.ts).
 * 1. A fast walk (8 m hops every rendered frame, faster than running): the grid is rebuilt in the worker and blended
 *    in; the page-side work per frame stays small and no console error appears.
 * 2. A wide view from the highest ground over the valley, graded vs the old uniform grid (`?terrain=uniform`), for
 *    cracks and the horizon (docs/shots/world2-w6-view-{graded,uniform}.png).
 * SwiftShader renders ~3 fps, so real frame hitches cannot be measured here; the page-side terrain time is.
 */
type TF = { state: any; tick: (dt: number) => void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type Stats = { tier: string; verts: number; builds: number; lastMs: number; lastHits: number; lastMisses: number; loadMs: number; maxApplyMs: number; worker: boolean; lastMaxDelta: number; pending: boolean; morphing: boolean };
const NOISE = [/GPU stall due to ReadPixels/i, /GL_CLOSE_PATH_NV|WebGL: too many errors/i, /Automatic fallback to software WebGL/i];

async function open(query: string) {
  const { browser, page } = await launch({ width: 956, height: 440 }, query);
  const logs: string[] = [];
  page.on('console', (m) => {
    if ((m.type() === 'error' || m.type() === 'warning') && !NOISE.some((r) => r.test(m.text()))) logs.push(`${m.type()}: ${m.text()}`);
  });
  page.on('pageerror', (e) => logs.push(`pageerror: ${e.message}`));
  await page.addStyleTag({ content: '#q1-scene{display:none!important}' });
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  await page.waitForTimeout(2000);
  return { browser, page, logs };
}

const stats = (page: Page) => page.evaluate(() => ({ ...(window as unknown as { __tfTerrain: Stats }).__tfTerrain }));

async function viewPose(page: Page) {
  const mod = '/@fs' + path.resolve('shared/terrain.ts');
  return page.evaluate(
    async ([mod]) => {
      const t = (window as unknown as { __tf: TF }).__tf;
      const { createHeightContext } = await import(/* @vite-ignore */ mod as string);
      const c = createHeightContext(t.state.seed, t.state.mapId, 2);
      // highest dry ground within 700 m of the camp, looking back at the camp
      let best = { x: 0, z: 0, y: -1e9 };
      for (let x = -700; x <= 700; x += 25)
        for (let z = -700; z <= 700; z += 25) {
          const px = t.state.camp.x + x;
          const pz = t.state.camp.z + z;
          if (Math.abs(px) > 1000 || Math.abs(pz) > 1000) continue;
          const y = c.heightAt(px, pz);
          if (y > best.y) best = { x: px, z: pz, y };
        }
      return { x: best.x, z: best.z, yaw: Math.atan2(t.state.camp.x - best.x, t.state.camp.z - best.z) };
    },
    [mod] as const,
  );
}

async function standAt(page: Page, p: { x: number; z: number; yaw: number }) {
  await page.evaluate((p) => {
    const t = (window as unknown as { __tf: TF }).__tf;
    const pl = t.state.player;
    pl.position.x = p.x;
    pl.position.z = p.z;
    pl.velocity.x = pl.velocity.z = 0;
    pl.yaw = p.yaw;
    t.tick(0.05);
  }, p);
}

test('world2-w6: graded terrain follows a fast walk without page-side hitches or console errors', async () => {
  test.setTimeout(600_000);
  const { browser, page, logs } = await open('?world=2');
  const s0 = await stats(page);
  expect(s0.worker).toBe(true);
  const old = { low: 161 ** 2, medium: 241 ** 2, high: 361 ** 2 }[s0.tier as 'low' | 'medium' | 'high'];
  expect(s0.verts).toBeLessThan(old);
  // 640 m east-north-east in 8 m hops, one hop per rendered frame
  const start = await page.evaluate(() => {
    const t = (window as unknown as { __tf: TF }).__tf;
    return { x: t.state.camp.x, z: t.state.camp.z };
  });
  let deltas = 0;
  for (let k = 1; k <= 80; k++) {
    await standAt(page, { x: Math.max(-1000, Math.min(1000, start.x + k * 7.4)), z: Math.max(-1000, Math.min(1000, start.z + k * 3)), yaw: 1.19 });
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => r(0))));
    deltas = Math.max(deltas, (await stats(page)).lastMaxDelta);
  }
  for (let i = 0; i < 40 && ((await stats(page)).pending || (await stats(page)).morphing); i++) await page.waitForTimeout(250);
  const s1 = await stats(page);
  console.log(
    `W6 ${s1.tier}: ${s1.verts} vertices (old uniform ${old}); load build ${s1.loadMs} ms; ${s1.builds - 1} rebuilds on a 600 m walk, ` +
      `worker ${s1.lastMs} ms/build (${s1.lastHits} cached, ${s1.lastMisses} new samples); page-side max ${s1.maxApplyMs.toFixed(1)} ms/frame; ` +
      `largest height change blended by a recentre ${deltas} m`,
  );
  expect(s1.builds).toBeGreaterThan(5);
  expect(s1.maxApplyMs).toBeLessThan(16);
  expect([...new Set(logs)]).toEqual([]);
  await browser.close();
});

test('world2-w6: wide view over the valley — graded vs the old uniform grid (no cracks, same horizon)', async () => {
  test.setTimeout(600_000);
  for (const mode of ['graded', 'uniform'] as const) {
    const { browser, page, logs } = await open(mode === 'graded' ? '?world=2' : '?world=2&terrain=uniform');
    const pose = await viewPose(page);
    await standAt(page, pose);
    for (let i = 0; i < 30; i++) {
      await page.waitForTimeout(400);
      const s = await page.evaluate(() => (window as unknown as { __tfTerrain?: Stats }).__tfTerrain);
      if (mode === 'uniform' || (s && !s.pending && !s.morphing && i > 6)) break;
    }
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `docs/shots/world2-w6-view-${mode}.png` });
    expect([...new Set(logs)]).toEqual([]);
    await browser.close();
  }
});
