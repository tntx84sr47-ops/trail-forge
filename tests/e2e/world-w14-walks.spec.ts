/**
 * WORLD W14 — the W11 first-hour walk on High and at night (QUEUE-WORLD-4, LEAD 2026-12-07). Same route, steering and
 * sampling as tests/e2e/world-w11-first-hour.spec.ts (camp → nearest village → the first story site, real look + move
 * commands along the v2 trail route, up to 3 minutes of real time, 956x440 touch, lite tier), two more runs on v2:
 * High at midday (what a fast phone steps up to), and Low at night (what a phone starts on, after dark: lanterns,
 * night sky, darker grade). Writes the summaries next to the Low baseline: docs/world/first-hour-walk-w14.json.
 * Asserts: the walk arrives, no page errors, draws p95 within the lite budget (150). Triangles are recorded, not judged:
 * LEAD decides a High number from these (proposal in docs/world/PERF-BUDGET.md, W14). SwiftShader is not a phone:
 * fps and long frames are trend only.
 */
import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { launch } from './helpers/touch';

const BUDGET = JSON.parse(fs.readFileSync(path.resolve('data/perf-budget.json'), 'utf8')).lite as { drawCalls: number; triangles: number };

/** Close the prologue dialog the way a player does (its "Skip all" button), so shots show the world. */
async function skipStory(page: Page) {
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => /skip all|пропустить всё/i.test(x.textContent ?? '') && (x as HTMLElement).offsetParent);
    (b as HTMLButtonElement | undefined)?.click();
  });
}
const OUT = path.resolve('docs/world/first-hour-walk-w14.json');
const WALK_MS = Number(process.env.W14_WALK_MS ?? 180_000);
const RUNS = [
  { key: 'v2-high-day', world: 2, q: 'high', tod: 0.42 },
  { key: 'v2-low-night', world: 2, q: 'low', tod: 0.9 },
] as const;
const SHARED = '/@fs' + path.resolve('shared');

type Sample = { t: number; leg: number; x: number; z: number; draws: number; tris: number; fps: number };

async function plan(page: Page) {
  return page.evaluate(async (shared) => {
    const tf = (window as unknown as { __tf: any }).__tf;
    const s = tf.state;
    const story = await import(/* @vite-ignore */ shared + '/story.ts');
    const terrain = await import(/* @vite-ignore */ shared + '/terrain.ts');
    const nav = await import(/* @vite-ignore */ shared + '/world/path.ts');
    const ctx = s.worldV === 2 ? terrain.createHeightContext(s.seed, s.mapId, 2) : null;
    // v2: follow the trail graph like the map's route line (roads, bridges); v1: straight, with the stuck sidestep
    const via = (a: { x: number; z: number }, b: { x: number; z: number }) => {
      const pts = ctx ? (nav.trailRoute(ctx, a, b) as { x: number; z: number }[] | null) : null;
      return (pts && pts.length > 1 ? pts.slice(1) : [b]).map((q) => ({ x: q.x, z: q.z }));
    };
    tf.goCamp();
    const c = s.camp;
    const v = [...s.villages].sort((a: any, b: any) => Math.hypot(a.center.x - c.x, a.center.z - c.z) - Math.hypot(b.center.x - c.x, b.center.z - c.z))[0];
    const t = (story.storyTargets(s) as { x: number; z: number; id?: string; kind?: string }[])[0] ?? null;
    return {
      mapId: s.mapId as string,
      worldV: (s.worldV ?? 1) as number,
      legs: [
        { name: 'camp → ' + (v?.id ?? 'village'), x: v.center.x, z: v.center.z, r: 9, via: via(s.player.position, v.center) },
        ...(t ? [{ name: 'village → story ' + (t.id ?? t.kind ?? 'site'), x: t.x, z: t.z, r: 6, via: via(v.center, t) }] : []),
      ],
    };
  }, SHARED);
}

for (const run of RUNS) {
  const world = run.world;
  test(`W14 first-hour walk ${run.key}: camp → village → first story site within the phone draw budget`, async () => {
    test.setTimeout(WALK_MS + 240_000);
    const { browser, page } = await launch({ width: 956, height: 440 }, `?world=${world}`);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.evaluate((run) => {
      const tf = (window as unknown as { __tf: any }).__tf;
      tf.command({ type: 'setQuality', q: run.q });
      tf.state.weather = 'clear';
      tf.state.timeOfDay = run.tod;
      // long-frame recorder from the real animation frames
      const w = window as unknown as { __w11: { long: number[]; frames: number; last: number } };
      w.__w11 = { long: [], frames: 0, last: performance.now() };
      const loop = (now: number) => {
        const d = now - w.__w11.last;
        w.__w11.last = now;
        w.__w11.frames++;
        if (d > 100) w.__w11.long.push(Math.round(d));
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }, run);
    const route = await plan(page);
    console.log('W14 route', run.key, JSON.stringify(route));
    const samples: Sample[] = [];
    const t0 = Date.now();
    let leg = 0;
    const arrived: { leg: string; s: number }[] = [];
    let wp = 0;
    let best = Infinity;
    let still = 0;
    let side = 0;
    while (Date.now() - t0 < WALK_MS && leg < route.legs.length) {
      const L = route.legs[leg]!;
      const W = L.via[Math.min(wp, L.via.length - 1)]!;
      const last = wp >= L.via.length - 1;
      // The sim walks by ticks (under webdriver the page loop only draws): 1 game second per step, at the real
      // walk / jog speed through the real move command; the frames in between are drawn for real at that spot.
      const r = await page.evaluate(
        ({ W, L, last, side }) => {
          const tf = (window as unknown as { __tf: any }).__tf;
          const p = tf.state.player.position;
          const d = Math.hypot(W.x - p.x, W.z - p.z);
          const dl = Math.hypot(L.x - p.x, L.z - p.z);
          if (!last || dl > L.r) {
            tf.command({ type: 'look', yaw: Math.atan2(W.x - p.x, W.z - p.z), pitch: -0.08 });
            tf.command({ type: 'move', x: side, z: side ? 0.3 : 1, sprint: dl > 25 });
            for (let i = 0; i < 10; i++) tf.tick(0.1);
          } else tf.command({ type: 'move', x: 0, z: 0, sprint: false });
          const st = tf.stats();
          return { d, dl, x: p.x, z: p.z, draws: st.drawCalls as number, tris: st.triangles as number, fps: st.fps as number };
        },
        { W, L, last, side },
      );
      samples.push({ t: Math.round((Date.now() - t0) / 100) / 10, leg, x: Math.round(r.x), z: Math.round(r.z), draws: r.draws, tris: r.tris, fps: r.fps });
      if (side) side = Math.abs(side) > 2 ? 0 : side + Math.sign(side) * 0.5; // a short sidestep, then on again
      if (r.dl < best - 1) {
        best = r.dl;
        still = 0;
      } else if (++still >= 6) {
        side = samples.length % 2 ? 1 : -1; // stuck on a rock / tree / fence: step aside
        still = 0;
      }
      if (!last && r.d < 4) wp++;
      if (last && r.dl <= L.r) {
        arrived.push({ leg: L.name, s: Math.round((Date.now() - t0) / 1000) });
        await skipStory(page);
        await page.waitForTimeout(1500);
        await page.screenshot({ path: path.resolve(`docs/shots/world-w14-${run.key}-leg${leg + 1}-956x440.png`) });
        leg++;
        wp = 0;
        best = Infinity;
      }
      await page.waitForTimeout(400);
    }
    await page.evaluate(() => (window as unknown as { __tf: any }).__tf.command({ type: 'move', x: 0, z: 0, sprint: false }));
    const rec = await page.evaluate(() => (window as unknown as { __w11: { long: number[]; frames: number } }).__w11);
    await browser.close();

    const draws = samples.map((s) => s.draws).filter((d) => d > 0).sort((a, b) => a - b);
    const tris = samples.map((s) => s.tris).sort((a, b) => a - b);
    const q = (a: number[], p: number) => a[Math.min(a.length - 1, Math.floor(a.length * p))] ?? 0;
    const worst = [...samples].sort((a, b) => b.draws - a.draws).slice(0, 5);
    const summary = {
      run: run.key,
      world,
      quality: run.q,
      timeOfDay: run.tod,
      mapId: route.mapId,
      route: route.legs.map((l) => l.name),
      arrived,
      seconds: Math.round((Date.now() - t0) / 1000),
      samples: samples.length,
      draws: { p50: q(draws, 0.5), p95: q(draws, 0.95), max: draws[draws.length - 1] ?? 0 },
      tris: { p50: q(tris, 0.5), p95: q(tris, 0.95), max: tris[tris.length - 1] ?? 0 },
      fps: { p50: q(samples.map((s) => s.fps).sort((a, b) => a - b), 0.5) },
      frames: rec.frames,
      longFrames: { over100ms: rec.long.length, worstMs: Math.max(0, ...rec.long) },
      worst,
      errors: errors.slice(0, 5),
      track: samples.filter((_, i) => i % 4 === 0),
    };
    console.log('W14', JSON.stringify({ ...summary, track: undefined }));
    const prev = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : {};
    fs.writeFileSync(
      OUT,
      JSON.stringify({ ...prev, _doc: 'WORLD W14 walks (High day, Low night), tests/e2e/world-w14-walks.spec.ts; same route as the W11 Low baseline (first-hour-walk.json). 956x440 touch, SwiftShader (fps / long frames are trend only).', budget: BUDGET, [run.key]: summary }, null, 1) + '\n',
    );
    expect(errors, 'page errors on the walk').toEqual([]);
    expect(arrived.length, 'reached the village and the story site').toBe(route.legs.length);
    expect(summary.draws.p95, 'draws p95 within the lite budget').toBeLessThanOrEqual(BUDGET.drawCalls);
  });
}
