import { test, expect, type Page } from '@playwright/test';
import { launch } from './helpers/touch';
import path from 'node:path';

/**
 * T-36 audit A — every console error / warning / page error in a scripted `?world=2` walk.
 * 10 game minutes along trail routes (camp → villages, fast fixed steps in batches, real rendered frames between
 * batches) plus stops at a bridge, the lake, the coast and a dungeon door, and one dusk view. SwiftShader renders
 * ~3 fps, so the clock runs faster than the frames; every stop still renders several real frames.
 */
type TF = { state: any; tick: (dt: number) => void; command: (c: unknown) => void }; // eslint-disable-line @typescript-eslint/no-explicit-any
/** Messages that are not the game's (headless GPU / browser noise). Each entry says why. */
const NOISE: RegExp[] = [
  /GPU stall due to ReadPixels/i, // SwiftShader readback when Playwright screenshots
  /GL_CLOSE_PATH_NV|WebGL: too many errors/i, // SwiftShader driver chatter
  /Automatic fallback to software WebGL/i, // headless Chromium has no GPU
];

async function settle(page: Page, ms = 1500) {
  await page.waitForTimeout(ms);
}

test('world2 audit A: a scripted v2 walk logs no console errors or warnings', async () => {
  test.setTimeout(900_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?world=2');
  const logs: string[] = [];
  let all = 0;
  page.on('console', (m) => {
    all++;
    if (m.type() !== 'error' && m.type() !== 'warning') return;
    const t = `${m.type()}: ${m.text()}`;
    if (!NOISE.some((r) => r.test(t))) logs.push(t);
  });
  page.on('pageerror', (e) => logs.push(`pageerror: ${e.message}`));
  await page.addStyleTag({ content: '#q1-scene{display:none!important}' });
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  await settle(page, 2500);
  // the capture itself works: a known warning is seen (and then dropped from the audit list)
  await page.evaluate(() => console.warn('audit-a-probe'));
  await settle(page, 200);
  expect(logs.some((l) => l.includes('audit-a-probe'))).toBe(true);
  logs.length = 0;

  const mod = '/@fs' + path.resolve('shared/terrain.ts');
  const plan = await page.evaluate(
    async ([mod]) => {
      const t = (window as unknown as { __tf: TF }).__tf;
      const { createHeightContext } = await import(/* @vite-ignore */ mod as string);
      const c = createHeightContext(t.state.seed, t.state.mapId, 2);
      const w = c.world2;
      const routes: { x: number; z: number }[][] = [];
      for (const v of w.villages) {
        const r = w.path('camp', v.id, { openGates: true });
        if (r) routes.push(r.points.map((p: { x: number; z: number }) => ({ x: p.x, z: p.z })));
      }
      const b = w.bridges[0];
      const d = w.dungeons[0];
      return {
        routes,
        stops: [
          { name: 'bridge', x: b.x - Math.sin(b.yaw) * 12, z: b.z - Math.cos(b.yaw) * 12 },
          { name: 'lake (swim)', x: c.lake.x + c.lakeRadius * 0.4, z: c.lake.z },
          ...w.villages.filter((v: { id: string }) => /coast/.test(v.id)).map((v: { x: number; z: number }) => ({ name: 'coast', x: v.x + 30, z: v.z })),
          { name: 'dungeon', x: d.x + 8, z: d.z + 8 },
        ],
      };
    },
    [mod] as const,
  );
  expect(plan.routes.length).toBeGreaterThan(0);

  // 10 game minutes of walking: steer along the routes with the move command (same one the stick sends)
  const GAME_SEC = 600;
  let walked = 0;
  for (let batch = 0; walked < GAME_SEC; batch++) {
    const r = plan.routes[batch % plan.routes.length]!;
    walked += await page.evaluate(
      ([pts, from]) => {
        const t = (window as unknown as { __tf: TF }).__tf;
        const p = t.state.player;
        if (from === 0) {
          p.position.x = pts[0]!.x;
          p.position.z = pts[0]!.z;
        }
        let i = 1;
        let sec = 0;
        for (let k = 0; k < 400 && i < pts.length; k++) {
          const g = pts[i]!;
          const dx = g.x - p.position.x;
          const dz = g.z - p.position.z;
          if (Math.hypot(dx, dz) < 3) {
            i++;
            continue;
          }
          p.yaw = Math.atan2(dx, dz);
          t.command({ type: 'move', x: 0, z: 1 });
          t.tick(0.05);
          sec += 0.05;
        }
        return sec;
      },
      [r, 0] as const,
    );
    await settle(page, 600);
  }

  for (const s of plan.stops) {
    await page.evaluate(([x, z]) => {
      const t = (window as unknown as { __tf: TF }).__tf;
      t.state.player.position.x = x;
      t.state.player.position.z = z;
      for (let i = 0; i < 10; i++) t.tick(0.05);
    }, [s.x, s.z] as const);
    await settle(page, 4000);
  }

  // dusk at the camp
  await page.evaluate(() => {
    const t = (window as unknown as { __tf: TF }).__tf;
    t.state.player.position.x = t.state.camp.x + 6;
    t.state.player.position.z = t.state.camp.z + 6;
    t.state.timeOfDay = 0.76;
    for (let i = 0; i < 10; i++) t.tick(0.05);
  });
  await settle(page, 6000);
  await page.screenshot({ path: 'docs/shots/world2-audit-dusk.png' });

  console.log(`audit A: ${walked.toFixed(0)} game s walked over ${plan.routes.length} routes, stops: ${plan.stops.map((s) => s.name).join(', ')}; console messages seen ${all}, errors/warnings ${logs.length}`);
  for (const l of [...new Set(logs)]) console.log('  ' + l.slice(0, 300));
  expect([...new Set(logs)]).toEqual([]);
  await browser.close();
});
