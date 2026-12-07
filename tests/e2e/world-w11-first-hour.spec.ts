/**
 * WORLD W11 — first-hour walk baseline (QUEUE-WORLD-3, LEAD 2026-12-07).
 * A scripted walk on the phone viewport (956x440 touch, lite tier): camp → the nearest village → the first story site
 * (the chapter-0 target the HUD points at), steering with the real move command (the same sticky stick a thumb
 * drives), up to 3 minutes of real time. Every ~0.5 s it records draw calls / triangles of the frame just drawn
 * (window.__tf.stats, what the ?fps=1 meter shows), the game's fps reading, and every frame over 100 ms from
 * requestAnimationFrame. Writes the summary to docs/world/first-hour-walk.json (+ the v2 run), the baseline the
 * next runs are compared with: draws p50 / p95 / max must stay within the lite budget, and the walk must arrive.
 * SwiftShader is not a phone: fps and long frames are recorded for the trend only, never judged here.
 */
import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { launch } from './helpers/touch';

const BUDGET = JSON.parse(fs.readFileSync(path.resolve('data/perf-budget.json'), 'utf8')).lite as { drawCalls: number; triangles: number };
const OUT = path.resolve('docs/world/first-hour-walk.json');
const WALK_MS = Number(process.env.W11_WALK_MS ?? 180_000);
const SHARED = '/@fs' + path.resolve('shared');

type Sample = { t: number; leg: number; x: number; z: number; draws: number; tris: number; fps: number };

async function plan(page: Page) {
  return page.evaluate(async (shared) => {
    const tf = (window as unknown as { __tf: any }).__tf;
    const s = tf.state;
    const story = await import(/* @vite-ignore */ shared + '/story.ts');
    tf.goCamp();
    const c = s.camp;
    const v = [...s.villages].sort((a: any, b: any) => Math.hypot(a.center.x - c.x, a.center.z - c.z) - Math.hypot(b.center.x - c.x, b.center.z - c.z))[0];
    const t = (story.storyTargets(s) as { x: number; z: number; id?: string; kind?: string }[])[0] ?? null;
    return {
      mapId: s.mapId as string,
      worldV: (s.worldV ?? 1) as number,
      legs: [
        { name: 'camp → ' + (v?.id ?? 'village'), x: v.center.x, z: v.center.z, r: 9 },
        ...(t ? [{ name: 'village → story ' + (t.id ?? t.kind ?? 'site'), x: t.x, z: t.z, r: 6 }] : []),
      ],
    };
  }, SHARED);
}

for (const world of [1, 2] as const) {
  test(`W11 first-hour walk v${world}: camp → village → first story site within the phone draw budget`, async () => {
    test.setTimeout(WALK_MS + 240_000);
    const { browser, page } = await launch({ width: 956, height: 440 }, `?world=${world}`);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.evaluate(() => {
      const tf = (window as unknown as { __tf: any }).__tf;
      tf.command({ type: 'setQuality', q: 'low' }); // what a phone starts on (auto steps up only when fast)
      tf.state.weather = 'clear';
      tf.state.timeOfDay = 0.42;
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
    });
    const route = await plan(page);
    console.log('W11 route', JSON.stringify(route));
    const samples: Sample[] = [];
    const t0 = Date.now();
    let leg = 0;
    const arrived: { leg: string; s: number }[] = [];
    while (Date.now() - t0 < WALK_MS && leg < route.legs.length) {
      const L = route.legs[leg]!;
      const r = await page.evaluate((L) => {
        const tf = (window as unknown as { __tf: any }).__tf;
        const p = tf.state.player.position;
        const d = Math.hypot(L.x - p.x, L.z - p.z);
        if (d > L.r) {
          tf.command({ type: 'look', yaw: Math.atan2(L.x - p.x, L.z - p.z), pitch: -0.08 });
          tf.command({ type: 'move', x: 0, z: 1, sprint: d > 25 });
        } else tf.command({ type: 'move', x: 0, z: 0, sprint: false });
        const st = tf.stats();
        return { d, x: p.x, z: p.z, draws: st.drawCalls as number, tris: st.triangles as number, fps: st.fps as number };
      }, L);
      samples.push({ t: Math.round((Date.now() - t0) / 100) / 10, leg, x: Math.round(r.x), z: Math.round(r.z), draws: r.draws, tris: r.tris, fps: r.fps });
      if (r.d <= L.r) {
        arrived.push({ leg: L.name, s: Math.round((Date.now() - t0) / 1000) });
        await page.screenshot({ path: path.resolve(`docs/shots/world-w11-v${world}-leg${leg + 1}-956x440.png`) });
        leg++;
      }
      await page.waitForTimeout(500);
    }
    await page.evaluate(() => (window as unknown as { __tf: any }).__tf.command({ type: 'move', x: 0, z: 0, sprint: false }));
    const rec = await page.evaluate(() => (window as unknown as { __w11: { long: number[]; frames: number } }).__w11);
    await browser.close();

    const draws = samples.map((s) => s.draws).filter((d) => d > 0).sort((a, b) => a - b);
    const tris = samples.map((s) => s.tris).sort((a, b) => a - b);
    const q = (a: number[], p: number) => a[Math.min(a.length - 1, Math.floor(a.length * p))] ?? 0;
    const worst = [...samples].sort((a, b) => b.draws - a.draws).slice(0, 5);
    const summary = {
      world,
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
    console.log('W11', JSON.stringify({ ...summary, track: undefined }));
    const prev = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : {};
    fs.writeFileSync(
      OUT,
      JSON.stringify({ ...prev, _doc: 'WORLD W11 baseline, tests/e2e/world-w11-first-hour.spec.ts. 956x440 touch, Low, SwiftShader (fps / long frames are trend only).', budget: BUDGET, [`v${world}`]: summary }, null, 1) + '\n',
    );
    expect(errors, 'page errors on the walk').toEqual([]);
    expect(arrived.length, 'reached the village and the story site').toBe(route.legs.length);
    expect(summary.draws.p95, 'draws p95 within the lite budget').toBeLessThanOrEqual(BUDGET.drawCalls);
  });
}
