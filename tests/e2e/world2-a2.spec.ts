import { test, expect, type Page } from '@playwright/test';
import { launch } from './helpers/touch';
import path from 'node:path';

/**
 * T-36 A2: v2 ground materials (roads per surface, river ribbons, region tint) and sector culling of the vegetation.
 * 956x440, SwiftShader, quality high. Shots in docs/shots/world2-a2-*.png.
 */
const VP = { width: 956, height: 440 };
/**
 * Draw-call caps (W8, LEAD e2e audit 2026-12-07). Road, bridge, meadow and coast keep A2's 150. The camp frame grew
 * since A2 with other stages' content in view: the camp horses (22 meshes each in actors/fauna.ts), villagers, the
 * hero (18), camp props, hitching rail and signposts. It measured 175–182 after W8 merged the pier posts (was up to 194).
 * The camp cap is 190 until the phone draw-call budget (GROK G3) owns this; the horse mesh is the biggest win left.
 */
const A2_CALLS = 150;
const A2_CAMP_CALLS = 190;

type TF = {
  state: any; // eslint-disable-line @typescript-eslint/no-explicit-any
  heightAt: (x: number, z: number) => number;
  command: (c: unknown) => void;
  sceneInfo: () => { drawCalls: number; triangles: number };
};
type Cull = { meshes: number; cells: number; visibleCells: number; instances: number; drawn: number };

async function standAt(page: Page, x: number, z: number, lookX: number, lookZ: number, pitch = -0.18) {
  await page.evaluate(
    ([x, z, lx, lz, pitch]) => {
      document.getElementById('tutSkip')?.click();
      const t = (window as unknown as { __tf: TF }).__tf;
      const p = t.state.player;
      p.position.x = x;
      p.position.z = z;
      p.position.y = t.heightAt(x, z) + 1;
      p.yaw = Math.atan2(lx - x, lz - z);
      p.pitch = pitch;
    },
    [x, z, lookX, lookZ, pitch],
  );
  await page.waitForTimeout(2500);
}

const frame = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { __tf: TF; __tfCull?: Cull };
    return { ...w.__tf.sceneInfo(), cull: { ...w.__tfCull! } };
  });

test('world2-a2: road/river materials and vegetation sector culling at 956x440 high', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch(VP, '?world=2');
  await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.command({ type: 'setQuality', q: 'high' }));
  const seed = await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.seed as number);
  const mod = '/@fs' + path.resolve('shared/terrain.ts');
  const m = await page.evaluate(
    async ([mod, seed]) => {
      const { createHeightContext } = await import(/* @vite-ignore */ mod as string);
      const w = createHeightContext(seed, 'moontrail', 2).world2;
      const road = (id: string) => w.roads.find((r: { id: string }) => r.id === id)?.pts;
      const br = w.bridges.find((b: { surface: string }) => b.surface !== 'bridge_or_ferry');
      return {
        campRoad: road(w.roads[0].id),
        roadIds: w.roads.map((r: { id: string }) => r.id),
        bridge: br,
        meadow: road('meadow~hay_hill'),
        coast: road('coast_east~lighthouse'),
      };
    },
    [mod, seed] as const,
  );
  // the story card would cover the shots; hide it without advancing the story
  await page.addStyleTag({ content: '#q1-scene{display:none!important}' });
  await standAt(page, -20, 20, 0, 0);

  // 1) camp: look along the first trail out of camp
  const cr = m.campRoad as { x: number; z: number }[];
  await standAt(page, cr[1]!.x, cr[1]!.z, cr[4]!.x, cr[4]!.z);
  const f1 = await frame(page);
  await page.screenshot({ path: 'docs/shots/world2-a2-camp-trail.png' });

  // culling: half the vegetation ring is behind the camera -> far fewer instances drawn than exist
  expect(f1.cull.meshes).toBeGreaterThan(0);
  expect(f1.cull.drawn).toBeLessThan(f1.cull.instances * 0.7);
  expect(f1.cull.visibleCells).toBeLessThan(f1.cull.cells);

  // 2) a plank bridge over a v2 river
  const b = m.bridge as { x: number; z: number; yaw: number };
  const sx = Math.cos(b.yaw);
  const sz = -Math.sin(b.yaw);
  await standAt(page, b.x + sx * 16 - Math.sin(b.yaw) * 10, b.z + sz * 16 - Math.cos(b.yaw) * 10, b.x, b.z, -0.25);
  const f2 = await frame(page);
  await page.screenshot({ path: 'docs/shots/world2-a2-river-bridge.png' });

  // 3) meadow (grass trail, warm meadow tint) and 4) the sandy lighthouse coast
  const along = async (pts: { x: number; z: number }[], shot: string) => {
    const i = Math.floor(pts.length * 0.4);
    await standAt(page, pts[i]!.x, pts[i]!.z, pts[i + 3]!.x, pts[i + 3]!.z, -0.12);
    const f = await frame(page);
    await page.screenshot({ path: `docs/shots/world2-a2-${shot}.png` });
    return f;
  };
  const f3 = await along(m.meadow, 'meadow');
  const f4 = await along(m.coast, 'coast');

  for (const f of [f1, f2, f3, f4]) console.log('calls', f.drawCalls, 'tris', f.triangles, 'cull', JSON.stringify(f.cull));
  for (const f of [f1, f2, f3, f4]) {
    expect(f.drawCalls).toBeLessThanOrEqual(f === f1 ? A2_CAMP_CALLS : A2_CALLS);
    expect(f.triangles).toBeLessThanOrEqual(1_300_000);
  }
  await browser.close();
});
