/**
 * GFX-25 (ITEMS/GFX): the workshop yard shows the job. A village production site (sawmill, kiln, smelter, forge …,
 * shared/production.ts) runs real jobs that were only visible in the 📋 board. Now, beside the village building that
 * hosts it, two piles tell the story: the inputs running jobs still hold (job.res + job.side: logs, hides, fibre …)
 * shrink as units finish, and the finished output waiting to be claimed (prod.box: planks, charcoal, ingots …) grows.
 * Pure model, without three: what lies where, in the GFX-7 goods shapes (store-goods-model.ts), read-only.
 */
import type { GameState } from '@shared/types.ts';
import { goodsLayout, layoutKey, type Piece } from './store-goods-model.ts';

type Stack = { id: string; qty: number };
type Job = { site: string; res?: Record<string, number>; side?: Record<string, number> };
type Prod = { jobs?: Job[]; box?: Record<string, Record<string, Record<string, number>>> };
type VB = { id: string; type: string; x: number; z: number; rot: number };

/** Sites that work with fire stand at the village forge; the others at its workshop (each falls back to the other,
 * then to FALLBACK). */
export const FIRE_SITES: ReadonlySet<string> = new Set(['smelter', 'forge', 'kiln', 'brickworks']);
export const anchorType = (kind: string): 'forge' | 'workshop' => (FIRE_SITES.has(kind) ? 'forge' : 'workshop');
/** A young village has neither yet: its crew works in the warehouse yard, or by the hearth. */
export const FALLBACK = ['warehouse', 'hearth'] as const;

/** Distance from the building centre to the piles (a village building is about 2.6 m across its half). */
export const YARD_OUT = 3.3;
/** Piles are drawn larger than on a crate top (village yards use 2). */
export const WORK_SCALE = 1.7;
/** Input pile at −ALONG, output pile at +ALONG along the wall. */
export const ALONG = 0.95;

export type SitePile = { site: string; kind: string; inp: Stack[]; out: Stack[] };
export type YardAnchor = { id: string; type: string; x: number; z: number; rot: number; piles: SitePile[] };

const prodOf = (state: GameState): Prod | undefined => (state as { market?: { prod?: Prod } }).market?.prod;

function add(m: Map<string, number>, rec: Record<string, number> | undefined): void {
  if (!rec) return;
  for (const [id, q] of Object.entries(rec)) if (q > 0 && Number.isFinite(q)) m.set(id, (m.get(id) ?? 0) + q);
}
const stacks = (m: Map<string, number> | undefined): Stack[] =>
  m ? [...m].map(([id, qty]) => ({ id, qty })).sort((a, b) => b.qty - a.qty || (a.id < b.id ? -1 : 1)) : [];

/**
 * The piles of every site with something to show, grouped by the village building they stand at.
 * `near` keeps only villages whose edge is within `r` of the point.
 */
export function workYards(state: GameState, near?: { x: number; z: number; r: number }): YardAnchor[] {
  const prod = prodOf(state);
  if (!prod) return [];
  const inp = new Map<string, Map<string, number>>();
  const out = new Map<string, Map<string, number>>();
  for (const j of prod.jobs ?? []) {
    if (typeof j?.site !== 'string') continue;
    let m = inp.get(j.site);
    if (!m) inp.set(j.site, (m = new Map()));
    add(m, j.res);
    add(m, j.side);
  }
  for (const bySite of Object.values(prod.box ?? {})) {
    for (const [site, items] of Object.entries(bySite ?? {})) {
      let m = out.get(site);
      if (!m) out.set(site, (m = new Map()));
      add(m, items);
    }
  }
  const anchors = new Map<string, YardAnchor>();
  for (const site of [...new Set([...inp.keys(), ...out.keys()])].sort()) {
    const pile: SitePile = { site, kind: site.split(':')[0], inp: stacks(inp.get(site)), out: stacks(out.get(site)) };
    if (!pile.inp.length && !pile.out.length) continue;
    const vid = site.slice(pile.kind.length + 1);
    const v = state.villages?.find((x) => x.id === vid);
    if (!v) continue;
    if (near && Math.hypot(v.center.x - near.x, v.center.z - near.z) > near.r + (v.radius ?? 0)) continue;
    const want = anchorType(pile.kind);
    const bs = v.buildings as unknown as VB[];
    let b: VB | undefined;
    for (const t of [want, want === 'forge' ? 'workshop' : 'forge', ...FALLBACK]) if ((b = bs.find((x) => x.type === t))) break;
    if (!b) continue;
    let a = anchors.get(b.id);
    if (!a) anchors.set(b.id, (a = { id: b.id, type: b.type, x: b.x, z: b.z, rot: b.rot ?? 0, piles: [] }));
    a.piles.push(pile);
  }
  return [...anchors.values()];
}

/**
 * Pieces of one site's two piles, in yard-local space: +x points out of the wall at YARD_OUT, the input pile at
 * z = −ALONG, the output pile at z = +ALONG (both scaled by WORK_SCALE, on the ground: y from 0).
 */
export function pileLayout(p: SitePile): Piece[] {
  const S = WORK_SCALE;
  const out: Piece[] = [];
  for (const [rows, dz] of [[p.inp, -ALONG], [p.out, ALONG]] as const) {
    for (const q of goodsLayout(rows, 0.42)) out.push({ ...q, x: q.x * S + YARD_OUT, y: q.y * S, z: q.z * S + dz * S, s: S });
  }
  return out;
}

/** The four sides of a building, a quarter turn apart from its +x; a site takes the k-th free one. */
export const sideTurn = (k: number): number => (k * Math.PI) / 2;

/** Change key: the piece layout of every pile (pieces grow with the log of the stock, so small changes keep the key). */
export function yardKey(anchors: ReadonlyArray<YardAnchor>): string {
  return anchors
    .map((a) => `${a.id}@${a.x.toFixed(1)},${a.z.toFixed(1)}:` + a.piles.map((p) => `${p.site}<${layoutKey(p.inp)}>${layoutKey(p.out)}`).join('|'))
    .join(';');
}
