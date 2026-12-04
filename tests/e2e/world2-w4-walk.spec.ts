import { test, expect, type Page } from '@playwright/test';
import { launch, tap } from './helpers/touch';
import path from 'node:path';

/**
 * T-36 W4 — child mode in world v2: a real tap on the ground starts a walk; a walk to the nearest village (~400 m, far
 * beyond one tap) follows the planned route: by road, over bridges, never into deep water, and ends in the village.
 * SwiftShader renders ~3 fps, so extra fixed steps (`__tf.tick(0.05)`) run the same walk loop faster.
 */
const VP = { width: 956, height: 440 };
type TF = { state: any; game: any; tick: (dt: number) => void; command: (c: unknown) => void }; // eslint-disable-line @typescript-eslint/no-explicit-any

const pos = (page: Page) => page.evaluate(() => {
  const t = (window as unknown as { __tf: TF }).__tf;
  const p = t.state.player;
  return { x: p.position.x as number, z: p.position.z as number, swim: !!p.swimming, walking: !!t.state.walkTarget };
});

test('world2-w4: child mode walks to a village by road (real tap starts a walk, the route follows trails and bridges)', async () => {
  test.setTimeout(480_000);
  const { browser, page, cdp } = await launch(VP, '?world=2');
  await page.addStyleTag({ content: '#q1-scene{display:none!important}' });
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.command({ type: 'openPanel', panel: null }));
  await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.command({ type: 'setChildMode', on: true }));
  await page.waitForFunction(() => document.getElementById('hud')!.classList.contains('child-mode'), null, { timeout: 15_000 });

  // 1) a real tap on the ground starts a walk
  await page.waitForTimeout(1500);
  // the camera looks down at this viewport: taps in the upper half land a few metres ahead (lower ones at the feet)
  await page.evaluate(() => {
    const g = (window as unknown as { __tf: TF }).__tf.game;
    const orig = g.command.bind(g);
    (window as unknown as { __walks: unknown[] }).__walks = [];
    g.command = (c: { type: string }, id?: string) => {
      if (c.type === 'walkTo') (window as unknown as { __walks: unknown[] }).__walks.push(c);
      return orig(c, id);
    };
  });
  let walked = false;
  for (const pt of [{ x: 480, y: 150 }, { x: 420, y: 170 }, { x: 540, y: 130 }]) {
    await tap(cdp, pt, 90);
    walked = await page
      .waitForFunction(() => (window as unknown as { __walks: unknown[] }).__walks.length > 0, null, { timeout: 4000 })
      .then(() => true)
      .catch(() => false);
    if (walked) break;
  }
  expect(walked).toBe(true);
  await page.evaluate(() => ((window as unknown as { __tf: TF }).__tf.state.walkTarget = null));

  // 2) walk to the nearest village
  const seed = await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.seed as number);
  const mod = '/@fs' + path.resolve('shared/terrain.ts');
  const village = await page.evaluate(
    async ([mod, seed]) => {
      const { createHeightContext } = await import(/* @vite-ignore */ mod as string);
      const w = createHeightContext(seed, 'moontrail', 2).world2;
      const p = (window as unknown as { __tf: TF }).__tf.state.player.position;
      let best: { id: string; x: number; z: number; radius: number; d: number } | null = null;
      for (const v of w.villages) {
        const d = Math.hypot(v.x - p.x, v.z - p.z);
        if (!best || d < best.d) best = { id: v.id, x: v.x, z: v.z, radius: v.radius, d };
      }
      return best!;
    },
    [mod, seed] as const,
  );
  expect(village.d).toBeGreaterThan(150);
  await page.evaluate(([x, z]) => (window as unknown as { __tf: TF }).__tf.command({ type: 'walkTo', x, z }), [village.x, village.z] as const);
  expect((await pos(page)).walking).toBe(true);

  // 3) run the walk; sample the route the child really takes
  const samples = await page.evaluate(
    async ([mod, seed]) => {
      const { createHeightContext } = await import(/* @vite-ignore */ mod as string);
      const water = await import(/* @vite-ignore */ (mod as string).replace('terrain.ts', 'world/water.ts'));
      const c = createHeightContext(seed, 'moontrail', 2);
      const t = (window as unknown as { __tf: TF }).__tf;
      const out = { n: 0, onRoad: 0, wet: 0, swim: 0, steps: 0, shotAt: -1 };
      for (let i = 0; i < 6000 && t.state.walkTarget; i++) {
        t.tick(0.05);
        out.steps++;
        if (i % 4) continue;
        const p = t.state.player.position;
        out.n++;
        const rd = c.world2.roadAt(p.x, p.z);
        if (rd && rd.d < rd.road.halfWidth + 4) out.onRoad++;
        const k = water.waterAt(c, p.x, p.z, 1.3).kind;
        if ((k === 'deep' || k === 'ford') && !water.bridgeDeckAt(c, p.x, p.z)) out.wet++;
        if (t.state.player.swimming) out.swim++;
        if (i === 1200) break; // pause mid-walk for a screenshot
      }
      return out;
    },
    [mod, seed] as const,
  );
  await page.waitForTimeout(6000); // camera catches up at SwiftShader fps
  await page.screenshot({ path: 'docs/shots/world2-w4-walk-road.png' });
  const rest = await page.evaluate(
    async ([mod, seed]) => {
      const { createHeightContext } = await import(/* @vite-ignore */ mod as string);
      const water = await import(/* @vite-ignore */ (mod as string).replace('terrain.ts', 'world/water.ts'));
      const c = createHeightContext(seed, 'moontrail', 2);
      const t = (window as unknown as { __tf: TF }).__tf;
      const out = { n: 0, onRoad: 0, wet: 0, swim: 0, steps: 0 };
      for (let i = 0; i < 6000 && t.state.walkTarget; i++) {
        t.tick(0.05);
        out.steps++;
        if (i % 4) continue;
        const p = t.state.player.position;
        out.n++;
        const rd = c.world2.roadAt(p.x, p.z);
        if (rd && rd.d < rd.road.halfWidth + 4) out.onRoad++;
        const k = water.waterAt(c, p.x, p.z, 1.3).kind;
        if ((k === 'deep' || k === 'ford') && !water.bridgeDeckAt(c, p.x, p.z)) out.wet++;
        if (t.state.player.swimming) out.swim++;
      }
      return out;
    },
    [mod, seed] as const,
  );
  await page.waitForTimeout(6000);
  await page.screenshot({ path: 'docs/shots/world2-w4-walk-village.png' });
  const end = await pos(page);
  const n = samples.n + rest.n;
  const onRoad = (samples.onRoad + rest.onRoad) / Math.max(1, n);
  console.log(`walk to ${village.id}: ${village.d.toFixed(0)} m straight, ${((samples.steps + rest.steps) * 0.05).toFixed(0)} s, on road ${(onRoad * 100).toFixed(0)} %, end ${Math.hypot(end.x - village.x, end.z - village.z).toFixed(1)} m from centre`);
  expect(end.walking).toBe(false);
  expect(Math.hypot(end.x - village.x, end.z - village.z)).toBeLessThan(Math.max(6, village.radius));
  expect(samples.swim + rest.swim).toBe(0);
  expect(samples.wet + rest.wet).toBe(0);
  expect(onRoad).toBeGreaterThan(0.5);
  await browser.close();
});
