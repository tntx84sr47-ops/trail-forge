/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD T33c follow-up in the real game (world v2, Low): the region forest stays within the lite triangle budget all
 * the way round. Two fixes: (1) sector-cull repacks a mesh whose visible set became empty right after the impostor
 * LOD rewrote its buffer (before, such a mesh drew every tree: ~0.82 M tris spikes on the meadow road); (2) on Low /
 * battery saver (no impostors) v2 trees stop at LOW_TREES_M. Turns the camera in 12 steps on the road west of camp
 * and expects every frame's trees under the 200k lite triangle budget. 956x440 emulated touch (SwiftShader).
 */
test('v2 Low: trees culled all the way round (no full-forest spikes)', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?world=2');
  await expect.poll(() => page.evaluate(() => (window as any).__tfRegionForest?.placed ?? 0), { timeout: 90_000 }).toBeGreaterThan(300);
  await page.evaluate(() => (window as any).__tf.command({ type: 'setQuality', q: 'low' }));
  await page.waitForTimeout(3000);
  const rows = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    const out: { yaw: number; tris: number; trees: number; cap: number }[] = [];
    const p = tf.state.player.position;
    p.x = -262;
    p.z = 29;
    p.y = tf.heightAt(p.x, p.z) + 1;
    for (let i = 0; i < 12; i++) {
      const yaw = (i * Math.PI) / 4;
      tf.state.player.yaw = yaw;
      tf.command({ type: 'look', yaw, pitch: 0.05 });
      for (let k = 0; k < 3; k++) tf.tick(0.05);
      await new Promise((r) => setTimeout(r, 300));
      let trees = 0;
      tf.scene.traverse((o: any) => {
        if (o.name !== 'trees') return;
        for (const m of o.children) {
          if (!m.isInstancedMesh || !m.visible || m.name === 'tree-colliders') continue;
          const g = m.geometry;
          trees += ((g.index ? g.index.count : g.attributes.position.count) / 3) * m.count;
        }
      });
      const s = tf.sceneInfo();
      out.push({ yaw: +yaw.toFixed(2), tris: s.triangles, trees: Math.round(trees), cap: (window as any).__tfTreeCull.maxDist?.() ?? -1 });
    }
    return out;
  });
  console.log('T33c tree cull', JSON.stringify(rows.map((r) => [r.yaw, Math.round(r.tris / 1000), Math.round(r.trees / 1000)])));
  for (const r of rows) {
    expect(r.cap).toBe(260);
    expect(r.trees, `trees at yaw ${r.yaw}`).toBeLessThan(200_000);
    expect(r.tris, `frame at yaw ${r.yaw}`).toBeLessThan(300_000);
  }
  await browser.close();
});
