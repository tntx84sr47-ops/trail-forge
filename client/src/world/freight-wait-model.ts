/**
 * GFX-32 (ITEMS/GFX): freight waits for a hauler. An open E11 freight job (shared/freight.ts) escrows its goods AT the
 * `from` village until a member takes the job and carries them, but nothing in the world showed the offer. Now, by the
 * village hearth, each job still waiting there is a roped bundle of its goods (GFX-7 shapes) on a low pallet, with a
 * pole flying the poster's colour (the GFX-28 palette) and an arrow board pointing the way to the destination village.
 * Taken (goods in the hauler's bag), delivered, cancelled or expired: gone.
 * Pure model, without three: which jobs wait where, the pallet places and the arrow's direction, read-only.
 */
import type { GameState } from '@shared/types.ts';
import { layoutKey, lookOf } from './store-goods-model.ts';
import { tagColor } from './hub-crates-model.ts';

type Job = { id?: string; by?: string; from?: string; dest?: string; item?: string; goods?: number; hauler?: string };
type VB = { id: string; type: string; x: number; z: number; rot?: number; stage?: string };

/** Bundles by one hearth (oldest jobs first). */
export const BUNDLES_MAX = 4;
/** How far from the hearth's centre the row stands, and the spacing along it (m). */
export const FREIGHT_OUT = 4.2;
export const BUNDLE_STEP = 1.05;
/** The building the bundles wait by (every village has a hearth; then the others). */
export const FREIGHT_AT = ['hearth', 'warehouse', 'market', 'hall'] as const;

export type Waiting = { id: string; item: string; qty: number; color: number; dest: string; dx: number; dz: number };
export type FreightSpot = { v: string; id: string; x: number; z: number; rot: number; jobs: Waiting[] };

/** Open jobs whose goods still wait at each village (a drawable good, untaken), oldest first, at most BUNDLES_MAX. */
export function freightSpots(state: GameState, near?: { x: number; z: number; r: number }): FreightSpot[] {
  const jobs = ((state as { market?: { fr?: { jobs?: Job[] } } }).market?.fr?.jobs ?? []).filter(
    (j) => typeof j?.id === 'string' && typeof j.from === 'string' && typeof j.item === 'string' && Number(j.goods) > 0 && !j.hauler && !!lookOf(j.item),
  );
  if (!jobs.length) return [];
  const out: FreightSpot[] = [];
  const byV = new Map<string, Job[]>();
  for (const j of jobs) {
    const l = byV.get(j.from!);
    if (l) l.push(j);
    else byV.set(j.from!, [j]);
  }
  for (const [vid, list] of byV) {
    const v = state.villages?.find((x) => x.id === vid);
    if (!v) continue;
    if (near && Math.hypot(v.center.x - near.x, v.center.z - near.z) > near.r + (v.radius ?? 0)) continue;
    const bs = v.buildings as unknown as VB[];
    let b: VB | undefined;
    for (const t of FREIGHT_AT) if ((b = bs.find((x) => x.type === t))) break;
    if (!b) continue;
    const ws: Waiting[] = [];
    for (const j of list.slice(0, BUNDLES_MAX)) {
      const d = state.villages?.find((x) => x.id === j.dest);
      const dx = d ? d.center.x - b.x : 0;
      const dz = d ? d.center.z - b.z : 0;
      const len = Math.hypot(dx, dz) || 1;
      ws.push({ id: j.id!, item: j.item!, qty: Number(j.goods), color: tagColor(j.by ?? j.id!), dest: j.dest ?? '', dx: dx / len, dz: dz / len });
    }
    out.push({ v: vid, id: b.id, x: b.x, z: b.z, rot: b.rot ?? 0, jobs: ws });
  }
  return out;
}

/** Bundle k's place along the row (row-local x, centred). */
export function bundleX(k: number, n: number): number {
  return (k - (n - 1) / 2) * BUNDLE_STEP;
}

/** Change key: which jobs, their goods look and where their arrows point. */
export function freightKey(ss: ReadonlyArray<FreightSpot>): string {
  return ss.map((s) => `${s.v}:` + s.jobs.map((j) => `${j.id}<${layoutKey([{ id: j.item, qty: j.qty }])}>${j.dest}`).join(',')).join('|');
}
