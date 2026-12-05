/* T-36 WE10 feasibility: ChatGPT's read-only EARTHWORKS-1 survey (review/chatgpt-earthworks,
 * docs/world/earthworks-reference.mjs) run against the REAL v2 terrain with a protection mask built from the
 * engine's own data (roads, rivers, lake, waterline, villages, camp, dungeons, POIs, lanterns, arenas, bridges).
 * Read-only: nothing is written to the terrain, no game state.
 *   git fetch origin review/chatgpt-earthworks
 *   npx tsx scripts/earthworks-feasibility.mts [--ref <path to earthworks-reference.mjs>] [--seed 42] [--step 40]
 * Without --ref the reference is read from the fetched review branch with `git show`.
 */
import { createHeightContext } from '../shared/terrain.ts';
import { WORLD2_PLAY_HALF } from '../shared/world/model.ts';
import { execSync } from 'node:child_process';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const arg = (k: string, d: string) => {
  const i = process.argv.indexOf('--' + k);
  return i > 0 ? process.argv[i + 1]! : d;
};
let ref = arg('ref', '');
if (!ref) {
  ref = join(mkdtempSync(join(tmpdir(), 'earthworks-')), 'earthworks-reference.mjs');
  writeFileSync(ref, execSync('git show FETCH_HEAD:docs/world/earthworks-reference.mjs 2>/dev/null || git show origin/review/chatgpt-earthworks:docs/world/earthworks-reference.mjs').toString());
}
const { surveyEarthworks } = (await import(pathToFileURL(ref).href)) as { surveyEarthworks: (p: object, t: object) => Record<string, unknown> & { ok: boolean; reason?: string } };

const seed = Number(arg('seed', '42'));
const STEP = Number(arg('step', '40'));
const c = createHeightContext(seed, 'moontrail', 2);
const w = c.world2!;
const near = (x: number, z: number, o: { x: number; z: number }, r: number) => (x - o.x) ** 2 + (z - o.z) ** 2 < r * r;

/** WE10 protection set v0 (what a player earthwork may not touch). */
function protectedWhy(x: number, z: number): string | null {
  if (Math.abs(x) > WORLD2_PLAY_HALF || Math.abs(z) > WORLD2_PLAY_HALF) return 'outside';
  const rd = w.roadAt(x, z);
  if (rd && (rd.w > 0 || rd.d < 4)) return 'road';
  const rv = w.riverAt(x, z);
  if (rv && rv.d < rv.river.width / 2 + 4) return 'river';
  if (near(x, z, c.lake, c.lakeRadius + 12)) return 'lake';
  if (c.heightAt(x, z) < c.waterLevel + 0.6) return 'waterline';
  if (near(x, z, c.camp, 25)) return 'camp';
  for (const v of w.villages) if (near(x, z, v, v.radius + 10)) return 'village';
  for (const d of w.dungeons) if (near(x, z, d, 30)) return 'dungeon';
  for (const b of w.bridges) if (near(x, z, b, b.length / 2 + 6)) return 'bridge';
  for (const p of w.poi) if (near(x, z, p, p.radius + 5)) return 'poi';
  for (const l of w.lanterns) if (near(x, z, l, 8)) return 'lantern';
  for (const a of w.bossArenas) if (near(x, z, a, a.radius + 5)) return 'arena';
  return null;
}
let lastWhy = '';
const terrain = {
  revision: 0,
  heightAt: c.heightAt,
  protectedAt: (x: number, z: number) => {
    const why = protectedWhy(x, z);
    if (why) lastWhy = why;
    return !!why;
  },
};

type Kind = 'garden' | 'terrace' | 'yard' | 'road';
const SHAPES: Record<Kind, { kind: 'terrace' | 'yard' | 'road'; length: number; width: number }> = {
  garden: { kind: 'terrace', length: 8, width: 6 },
  terrace: { kind: 'terrace', length: 20, width: 8 },
  yard: { kind: 'yard', length: 24, width: 16 },
  road: { kind: 'road', length: 40, width: 4 },
};
const out: Record<string, unknown> = { seed, step: STEP, shapes: SHAPES };
const t0 = performance.now();
let surveys = 0;
for (const name of Object.keys(SHAPES) as Kind[]) {
  const sh = SHAPES[name];
  const reasons: Record<string, number> = {};
  const byRegion: Record<string, { sites: number; ok: number }> = {};
  let sites = 0;
  let ok = 0;
  let edge = 0;
  const cuts: number[] = [];
  for (let x = -960; x <= 960; x += STEP)
    for (let z = -960; z <= 960; z += STEP) {
      if (protectedWhy(x, z)) continue; // the site centre itself must be free land
      sites++;
      const region = w.regionAt(x, z).id;
      const r = (byRegion[region] ??= { sites: 0, ok: 0 });
      r.sites++;
      // best of 4 orientations; a terrace/yard is level at the centre height, a road follows the slope (<= 12 %)
      let best: (Record<string, unknown> & { ok: boolean; reason?: string }) | null = null;
      for (const yaw of [0, Math.PI / 4, Math.PI / 2, (3 * Math.PI) / 4]) {
        const sx = x - Math.sin(yaw) * (sh.length / 2);
        const sz = z - Math.cos(yaw) * (sh.length / 2);
        const h0 = c.heightAt(sx, sz);
        const h1 = c.heightAt(sx + Math.sin(yaw) * sh.length, sz + Math.cos(yaw) * sh.length);
        const grade = sh.kind === 'road' ? Math.max(-0.12, Math.min(0.12, (h1 - h0) / sh.length)) : 0;
        const startY = sh.kind === 'road' ? h0 : c.heightAt(x, z);
        lastWhy = '';
        const res = surveyEarthworks({ revision: 0, kind: sh.kind, x: sx, z: sz, length: sh.length, width: sh.width, yaw, grade, crossfall: 0, startY }, terrain);
        surveys++;
        if (res.reason === 'protected-or-outside') res.reason = 'protected:' + lastWhy;
        if (res.ok && (!best || !best.ok || (res.cut as number) + (res.fill as number) < (best.cut as number) + (best.fill as number))) best = res;
        else if (!best) best = res;
      }
      if (best!.ok) {
        ok++;
        r.ok++;
        cuts.push((best!.cut as number) + (best!.fill as number));
        if (best!.requiresEdgeReview) edge++;
      } else reasons[best!.reason!] = (reasons[best!.reason!] ?? 0) + 1;
    }
  cuts.sort((a, b) => a - b);
  const q = (f: number) => (cuts.length ? Math.round(cuts[Math.floor(f * (cuts.length - 1))]! * 10) / 10 : null);
  out[name] = {
    sites,
    ok,
    okPct: Math.round((ok / Math.max(1, sites)) * 1000) / 10,
    edgeReviewPct: Math.round((edge / Math.max(1, ok)) * 1000) / 10,
    earthMovedM3: { p50: q(0.5), p90: q(0.9) },
    rejected: reasons,
    byRegion: Object.fromEntries(Object.entries(byRegion).map(([k, v]) => [k, `${v.ok}/${v.sites}`])),
  };
  console.log(name, JSON.stringify(out[name]));
}
out.surveyMs = Math.round(((performance.now() - t0) / surveys) * 100) / 100;
console.log(`surveys ${surveys}, ${out.surveyMs} ms each (incl. protection checks)`);
writeFileSync(arg('out', 'docs/world/we10-feasibility.json'), JSON.stringify(out, null, 2) + '\n');
