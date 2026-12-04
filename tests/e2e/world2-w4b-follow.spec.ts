import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';
import path from 'node:path';

/**
 * T-36 W4b — in world v2 Jacqueline follows the hero across a river by the bridge, never through the water.
 * The hero waits on the far bank; extra fixed steps (`__tf.tick`) run her AI faster than SwiftShader frames.
 */
type TF = { state: any; tick: (dt: number) => void; command: (c: unknown) => void }; // eslint-disable-line @typescript-eslint/no-explicit-any

test('world2-w4b: Jacqueline crosses the river by the bridge to reach the hero', async () => {
  test.setTimeout(300_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?world=2');
  await page.addStyleTag({ content: '#q1-scene{display:none!important}' });
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  const mod = '/@fs' + path.resolve('shared/terrain.ts');
  const res = await page.evaluate(
    async ([mod]) => {
      const t = (window as unknown as { __tf: TF }).__tf;
      const { createHeightContext } = await import(/* @vite-ignore */ mod as string);
      const pathMod = await import(/* @vite-ignore */ (mod as string).replace('terrain.ts', 'world/path.ts'));
      const follow = await import(/* @vite-ignore */ (mod as string).replace('terrain.ts', 'world/follow-v2.ts'));
      const water = await import(/* @vite-ignore */ (mod as string).replace('terrain.ts', 'world/water.ts'));
      const c = createHeightContext(t.state.seed, t.state.mapId, 2);
      let scene: { hero: { x: number; z: number }; jac: { x: number; z: number }; yaw: number } | null = null;
      for (const b of c.world2.bridges) {
        const fx = Math.sin(b.yaw);
        const fz = Math.cos(b.yaw);
        for (const off of [5, -5, 7, -7]) {
          const hero = { x: b.x + fx * 14 + fz * off, z: b.z + fz * 14 - fx * off };
          const jac = { x: b.x - fx * 12 + fz * off, z: b.z - fz * 12 - fx * off };
          if (pathMod.navPassable(c, hero.x, hero.z) && pathMod.navPassable(c, jac.x, jac.z) && !follow.lineClear(c, jac.x, jac.z, hero.x, hero.z)) {
            scene = { hero, jac, yaw: b.yaw + Math.PI };
            break;
          }
        }
        if (scene) break;
      }
      if (!scene) return null;
      const p = t.state.player;
      const place = () => {
        p.position.x = scene!.hero.x;
        p.position.z = scene!.hero.z;
        p.position.y = c.heightAt(scene!.hero.x, scene!.hero.z) + 0.1;
        p.velocity.x = p.velocity.z = 0;
        p.yaw = scene!.yaw; // looking back over the river at her
      };
      place();
      const j = t.state.companions.jacqueline;
      j.mode = 'follow';
      j.x = scene.jac.x;
      j.z = scene.jac.z;
      let wet = 0;
      let onDeck = 0;
      let i = 0;
      for (; i < 900; i++) {
        place();
        t.tick(0.05);
        const k = water.waterAt(c, j.x, j.z, 1.3).kind;
        if ((k === 'deep' || k === 'ford') && !water.bridgeDeckAt(c, j.x, j.z)) wet++;
        if (water.bridgeDeckAt(c, j.x, j.z)) {
          onDeck++;
          if (onDeck === 3) break; // pause on the bridge for the shot
        }
      }
      return { wet, onDeck, steps: i };
    },
    [mod] as const,
  );
  expect(res, 'a bridge with land on both banks').toBeTruthy();
  await page.waitForTimeout(6000); // camera catches up at SwiftShader fps
  await page.screenshot({ path: 'docs/shots/world2-w4b-jac-bridge.png' });
  const end = await page.evaluate(() => {
    const t = (window as unknown as { __tf: TF }).__tf;
    const p = t.state.player.position;
    const j = t.state.companions.jacqueline;
    for (let i = 0; i < 400 && Math.hypot(j.x - p.x, j.z - p.z) > 4.2; i++) t.tick(0.05);
    return Math.hypot(j.x - p.x, j.z - p.z);
  });
  console.log(`jacqueline: ${res!.steps} steps to the deck, on deck ${res!.onDeck}, wet ${res!.wet}, end ${end.toFixed(1)} m from the hero`);
  expect(res!.wet).toBe(0);
  expect(res!.onDeck).toBeGreaterThan(0);
  expect(end).toBeLessThan(4.5);
  await browser.close();
});
