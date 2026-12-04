import { test, expect, type Page } from '@playwright/test';
import { launch } from './helpers/touch';
import path from 'node:path';

/**
 * T-36 A1: the client runs on the same v2 ground as the rules (roads flattened, rivers carved, village plateaus).
 * 956x440, SwiftShader. Screens show the ground shape only; road/river materials are stage A2.
 */
const VP = { width: 956, height: 440 };

type TF = {
  state: any; // eslint-disable-line @typescript-eslint/no-explicit-any
  heightAt: (x: number, z: number) => number;
};

async function standAt(page: Page, x: number, z: number, lookX: number, lookZ: number) {
  await page.evaluate(
    ([x, z, lx, lz]) => {
      document.getElementById('tutSkip')?.click();
      const t = (window as unknown as { __tf: TF }).__tf;
      const p = t.state.player;
      p.position.x = x;
      p.position.z = z;
      p.position.y = t.heightAt(x, z) + 1;
      p.yaw = Math.atan2(lx - x, lz - z);
      p.pitch = -0.18;
    },
    [x, z, lookX, lookZ],
  );
  await page.waitForTimeout(2500);
}

test('world2-a1: client ground = shared v2 model; shots of the story stream and a ridge serpentine', async () => {
  test.setTimeout(180_000);
  const { browser, page } = await launch(VP, '?world=2');
  const seed = await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.seed as number);
  const worldV = await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.worldV as number);
  expect(worldV).toBe(2);
  // Build the model in the page from the same shared module the rules use (served by the Vite dev server).
  const mod = '/@fs' + path.resolve('shared/terrain.ts');
  const model = await page.evaluate(
    async ([mod, seed]) => {
      const { createHeightContext } = await import(/* @vite-ignore */ mod as string);
      const c = createHeightContext(seed, 'moontrail', 2);
      const t = (window as unknown as { __tf: TF }).__tf;
      const probes = [[0, 0], [-310, -225], [-600, -480], [430, 270], [250, 90]];
      return {
        diff: Math.max(...probes.map(([x, z]) => Math.abs(t.heightAt(x!, z!) - c.heightAt(x!, z!)))),
        bridge: c.world2.bridges.find((b: { surface: string }) => b.surface === 'bridge_or_ferry'),
        ridge: c.world2.roads.find((r: { id: string }) => r.id === 'ridge~summit_turn').pts,
      };
    },
    [mod, seed] as const,
  );
  expect(model.diff).toBeLessThan(1e-6);
  // Warm-up: the first frames after launch still run the intro camera.
  await standAt(page, -20, 20, 0, 0);
  // Story stream (ch1 crossing keeps its water): stand on the camp bank, look across.
  const b = model.bridge;
  await standAt(page, b.x - Math.sin(b.yaw) * 9, b.z - Math.cos(b.yaw) * 9, b.x, b.z);
  await page.screenshot({ path: 'docs/shots/world2-a1-stream.png' });
  // Ridge serpentine: middle of ridge -> summit_turn, looking uphill along the road.
  const pts = model.ridge as { x: number; z: number; y: number }[];
  const a = pts[Math.floor(pts.length * 0.35)]!;
  const c = pts[Math.floor(pts.length * 0.35) + 3]!;
  await standAt(page, a.x, a.z, c.x, c.z);
  const onRoad = await page.evaluate(([x, z]) => (window as unknown as { __tf: TF }).__tf.heightAt(x, z), [a.x, a.z]);
  expect(Math.abs(onRoad - a.y)).toBeLessThan(0.1);
  await page.screenshot({ path: 'docs/shots/world2-a1-ridge-road.png' });
  await browser.close();
});
