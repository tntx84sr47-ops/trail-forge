import { test, expect, type Page } from '@playwright/test';
import { launch, tap, touch, centerOf } from './helpers/touch';
import path from 'node:path';

/**
 * T-36 A3 — a real walk in world v2: from the camp along the trail to the first village, driven only by a finger on
 * the stick (CDP touch). The map screen is opened and closed by real taps (minimap, then the close button).
 *
 * SwiftShader renders ~3 fps, i.e. ~0.15 s of game time per second, so the 400 m walk would take ~10 min of wall time.
 * The test therefore adds extra fixed simulation steps (`__tf.tick(0.05)`) between frames. Those steps use the very same
 * move command the stick produced in the last rendered frame (main.ts sends `move` from hud.controls each frame), so
 * steering and speed still come from the finger; only the clock runs faster.
 */
const VP = { width: 956, height: 440 };
const STICK = { x: 110, y: 330 };
const STICK_R = 52;

type V = { x: number; z: number };
type TF = {
  state: any; // eslint-disable-line @typescript-eslint/no-explicit-any
  tick: (dt: number) => void;
  cameraBasis: () => { right: [number, number, number]; forward: [number, number, number] };
};

const tf = (page: Page) => page.evaluate(() => {
  const t = (window as unknown as { __tf: TF }).__tf;
  const b = t.cameraBasis();
  const p = t.state.player.position;
  return { x: p.x as number, z: p.z as number, right: b.right, forward: b.forward, panel: t.state.panel as string | null };
});

test('world2-a3: camp -> along the trail -> first village by a real finger on the stick; world map by real taps', async () => {
  test.setTimeout(480_000);
  const { browser, page, cdp } = await launch(VP, '?world=2');
  await page.addStyleTag({ content: '#q1-scene{display:none!important}' }); // story card would cover the shots
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  const seed = await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.seed as number);
  const mod = '/@fs' + path.resolve('shared/terrain.ts');
  // The route the map itself suggests: shortest trail (story gates closed) from the camp to the nearest village.
  const plan = await page.evaluate(
    async ([mod, seed]) => {
      const { createHeightContext } = await import(/* @vite-ignore */ mod as string);
      const w = createHeightContext(seed, 'moontrail', 2).world2;
      let best: { id: string; length: number; points: { x: number; z: number }[]; x: number; z: number; radius: number } | null = null;
      for (const v of w.villages) {
        const r = w.path('camp', v.id, { openGates: false });
        if (r && (!best || r.length < best.length)) best = { id: v.id, length: r.length, points: r.points, x: v.x, z: v.z, radius: v.radius };
      }
      return best!;
    },
    [mod, seed] as const,
  );
  expect(plan.length).toBeGreaterThan(150);

  // ---- world map: real tap on the minimap opens it, real tap on the close button closes it ----
  await page.waitForTimeout(1500);
  await tap(cdp, await centerOf(page, '#minimapWrap'));
  await page.waitForTimeout(700);
  expect(await page.evaluate(() => !(document.getElementById('mapV2') as HTMLElement).hidden)).toBe(true);
  // the quest goal of the bar is marked on the map
  expect(await page.evaluate(() => (document.getElementById('mapV2Canvas') as HTMLCanvasElement).dataset.goal)).toMatch(/^-?\d+,-?\d+$/);
  await page.screenshot({ path: 'docs/shots/world2-a3-map.png' });
  await tap(cdp, await centerOf(page, '#mapV2Close'));
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => (document.getElementById('mapV2') as HTMLElement).hidden)).toBe(true);

  // ---- the walk ----
  const pts = plan.points as V[];
  const start = await tf(page);
  expect(Math.hypot(start.x - pts[0]!.x, start.z - pts[0]!.z)).toBeLessThan(30);
  let cursor = 0;
  let maxOff = 0;
  let stuck = 0;
  let last = { x: start.x, z: start.z };
  let midShot = false;
  await touch(cdp, 'touchStart', [{ ...STICK, id: 1 }]);
  for (let step = 0; step < 900; step++) {
    const s = await tf(page);
    if (Math.hypot(s.x - plan.x, s.z - plan.z) < plan.radius * 0.6) break;
    // nearest route point ahead of the cursor, then aim 9 m further along the route
    let bi = cursor;
    let bd = Infinity;
    for (let i = cursor; i < Math.min(pts.length, cursor + 40); i++) {
      const d = Math.hypot(pts[i]!.x - s.x, pts[i]!.z - s.z);
      if (d < bd) {
        bd = d;
        bi = i;
      }
    }
    cursor = bi;
    maxOff = Math.max(maxOff, bd);
    let ti = bi;
    while (ti < pts.length - 1 && Math.hypot(pts[ti]!.x - s.x, pts[ti]!.z - s.z) < 9) ti++;
    const goal = ti >= pts.length - 1 ? { x: plan.x, z: plan.z } : pts[ti]!;
    const dx = goal.x - s.x;
    const dz = goal.z - s.z;
    const l = Math.hypot(dx, dz) || 1;
    // stick: screen up = camera forward, screen right = camera right (both projected on the ground)
    const fl = Math.hypot(s.forward[0], s.forward[2]) || 1;
    const rl = Math.hypot(s.right[0], s.right[2]) || 1;
    const up = (dx * s.forward[0] + dz * s.forward[2]) / (l * fl);
    const right = (dx * s.right[0] + dz * s.right[2]) / (l * rl);
    await touch(cdp, 'touchMove', [{ x: STICK.x + right * STICK_R, y: STICK.y - up * STICK_R, id: 1 }]);
    await page.waitForTimeout(120); // one rendered frame turns the finger into the move command
    await page.evaluate(() => {
      const t = (window as unknown as { __tf: TF }).__tf;
      for (let i = 0; i < 10; i++) t.tick(0.05);
    });
    const moved = Math.hypot(s.x - last.x, s.z - last.z);
    stuck = moved < 0.2 ? stuck + 1 : 0;
    last = { x: s.x, z: s.z };
    expect(stuck, `stuck at ${s.x.toFixed(1)},${s.z.toFixed(1)}`).toBeLessThan(25);
    if (!midShot && cursor > pts.length * 0.45) {
      midShot = true;
      await page.screenshot({ path: 'docs/shots/world2-a3-trail.png' });
    }
  }
  await touch(cdp, 'touchEnd', []);
  const end = await tf(page);
  const dist = Math.hypot(end.x - plan.x, end.z - plan.z);
  console.log(`walked to ${plan.id}: route ${plan.length.toFixed(0)} m, max off-route ${maxOff.toFixed(1)} m, end ${dist.toFixed(1)} m from centre`);
  expect(dist).toBeLessThan(plan.radius);
  expect(maxOff, 'stayed on the trail').toBeLessThan(8);
  // arrived: the village is around us
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/shots/world2-a3-village.png' });
  const near = await page.evaluate(
    ([x, z]) => (window as unknown as { __tf: TF }).__tf.state.villages.filter((v: { center: V }) => Math.hypot(v.center.x - x, v.center.z - z) < 60).map((v: { id: string }) => v.id),
    [end.x, end.z],
  );
  expect(near).toContain(plan.id);
  await browser.close();
});
