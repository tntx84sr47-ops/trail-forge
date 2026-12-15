/**
 * WORLD MAP-REAL-13: each village's surroundings (LIVEOPS GFX-HOMESTEADS H1–H3) on the v2 world map and the round minimap:
 * kitchen gardens in rows, orchards as two rows of tree dots, bee yards, and the dry-stone walls / hedgerows along the roads
 * leaving the village. Same layout as the 3D world (homesteadLots + wallRuns from the pure model, the env from
 * homesteads-env.ts, read-only imports), recomputed when a village grows or a player builds. ?homesteads=0 hides it too.
 */
import type { GameState } from '@shared/types.ts';
import { stables } from '@shared/world/stables.ts';
import { rails } from '@shared/world/horse-hitch.ts';
import { homesteadLots, homesteadsOn, wallRuns, type Lot, type WallRun } from '../../render/homesteads-model.ts';
import { homeEnv } from '../../render/homesteads-env.ts';

export interface MapHomes {
  lots: Lot[];
  walls: WallRun[];
}

/** Printed-map tints. */
export const HOME_TINT = { garden: '#6f8f3e', gardenRow: '#4f6a2a', orchard: '#a9c27a', tree: '#3f6a34', bees: '#e0b040', stone: '#7d7466', hedge: '#3f6a34' };

let cache: { key: string; v: MapHomes } | null = null;
export const mapHomesStats = { key: '', lots: 0, walls: 0, drawn: 0, mini: 0, ms: 0 };

/** What the 3D layer keys on (render/homesteads.ts): village growth, stables, rails, player builds. */
export function homesKey(st: GameState): string {
  const vb = st.villages.reduce((a, v) => a + v.buildings.length, 0);
  return `${st.seed}|${st.mapId}|${st.worldV ?? 1}|${vb}|${st.worldV === 2 ? stables(st).length : 0}|${st.worldV === 2 ? rails(st).length : 0}|${(st.builds ?? []).length}`;
}

export function homesFor(st: GameState): MapHomes {
  const key = homesKey(st);
  if (cache?.key === key) return cache.v;
  const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
  let v: MapHomes = { lots: [], walls: [] };
  const on = typeof location === 'undefined' || homesteadsOn(location.search);
  if (on && st.worldV === 2) {
    const env = homeEnv(st);
    if (env) {
      const lots = homesteadLots(env, st.seed);
      v = { lots, walls: wallRuns(env, env.roads ?? [], lots) };
    }
  }
  cache = { key, v };
  Object.assign(mapHomesStats, { key, lots: v.lots.length, walls: v.walls.length, ms: Math.round((typeof performance !== 'undefined' ? performance.now() : 0) - t0) });
  return v;
}

/** World point of a lot's local (u, v) (same frame as homesteads-model lotPoints). */
function lotAt(l: Lot, u: number, v: number): [number, number] {
  const cy = Math.cos(l.yaw), sy = Math.sin(l.yaw);
  return [l.x + u * cy + v * sy, l.z - u * sy + v * cy];
}

function rect(ctx: CanvasRenderingContext2D, l: Lot, X: (x: number) => number, Z: (z: number) => number): void {
  ctx.beginPath();
  ([[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]] as const).forEach(([a, b], i) => {
    const [x, z] = lotAt(l, a * l.w, b * l.d);
    if (i) ctx.lineTo(X(x), Z(z));
    else ctx.moveTo(X(x), Z(z));
  });
  ctx.closePath();
}

/** Lots and walls (under the village icons). `dim` = the dark minimap tile. Returns lots + wall runs drawn. */
export function drawHomes(ctx: CanvasRenderingContext2D, h: MapHomes, X: (x: number) => number, Z: (z: number) => number, k: number, dim = false): number {
  if (!h.lots.length && !h.walls.length) return 0;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // walls first: they run along the roads out of the village, the lots sit beside them
  for (const run of h.walls) {
    if (run.pts.length < 2) continue;
    ctx.strokeStyle = run.kind === 'stone' ? (dim ? 'rgba(215,205,185,.6)' : HOME_TINT.stone) : dim ? 'rgba(150,200,140,.6)' : HOME_TINT.hedge;
    ctx.lineWidth = run.kind === 'stone' ? Math.max(0.8, Math.min(1.6, k * 1.4)) : Math.max(1, Math.min(2.2, k * 2.2));
    ctx.beginPath();
    run.pts.forEach((p, i) => (i ? ctx.lineTo(X(p.x), Z(p.z)) : ctx.moveTo(X(p.x), Z(p.z))));
    ctx.stroke();
  }
  for (const l of h.lots) {
    if (l.kind === 'washing') continue; // a washing line is not a map feature
    rect(ctx, l, X, Z);
    ctx.globalAlpha = dim ? 0.6 : 0.9;
    ctx.fillStyle = l.kind === 'garden' ? HOME_TINT.garden : l.kind === 'orchard' ? HOME_TINT.orchard : HOME_TINT.bees;
    ctx.fill();
    ctx.globalAlpha = 1;
    const px = Math.max(l.w, l.d) * k; // size on screen
    if (px < 3) continue;
    if (l.kind === 'garden') { // beds in rows along the long side
      ctx.strokeStyle = HOME_TINT.gardenRow;
      ctx.lineWidth = Math.max(0.6, k * 0.5);
      ctx.beginPath();
      for (const v of [-0.25, 0, 0.25]) {
        const [x0, z0] = lotAt(l, -0.42 * l.w, v * l.d);
        const [x1, z1] = lotAt(l, 0.42 * l.w, v * l.d);
        ctx.moveTo(X(x0), Z(z0));
        ctx.lineTo(X(x1), Z(z1));
      }
      ctx.stroke();
    } else if (l.kind === 'orchard') { // two offset rows of fruit trees
      ctx.fillStyle = HOME_TINT.tree;
      const r = Math.max(0.7, Math.min(2, k * 1.3));
      ctx.beginPath();
      for (const [v, off] of [[-0.22, 0], [0.22, 0.5]] as const) {
        for (let i = 0; i < 5; i++) {
          const u = -0.4 + ((i + off) / 5) * 0.8;
          const [x, z] = lotAt(l, u * l.w, v * l.d);
          ctx.moveTo(X(x) + r, Z(z));
          ctx.arc(X(x), Z(z), r, 0, Math.PI * 2);
        }
      }
      ctx.fill();
    }
  }
  ctx.restore();
  return h.lots.filter((l) => l.kind !== 'washing').length + h.walls.length;
}

if (typeof window !== 'undefined') (window as unknown as { __tfMapHomes?: unknown }).__tfMapHomes = mapHomesStats;
