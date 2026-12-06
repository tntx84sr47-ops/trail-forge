/**
 * T-36 OD-2a N6 — the village work yard. Villagers with no node within a sane walk work the village stockpile
 * ('yard' errand: split logs, dress stone, twist fibre). Before, each one stood at a random point 3–8 m from the
 * centre and swung at thin air (owner QA: "chops the air"); in v2 that was most of all visible work.
 *
 * Now every kind has ONE fixed spot per village, 6.5–9 m from the centre, clear of buildings (3.5 m) and dry; the
 * workers gather around it, face it, and the client draws a chopping block with a log / a stone block / a fibre bundle
 * in front of each of them. Pure and deterministic (village id + building layout), cached; no state, no save change.
 */
import type { VillageState } from '../villages/types.ts';

export type YardKind = 'tree' | 'stone' | 'fiber';

export interface YardSpot {
  x: number;
  z: number;
}

const KIND_TURN: Record<YardKind, number> = { tree: 0, stone: 2.1, fiber: 4.2 };
const CLEAR_M = 3.5;
const cache = new Map<string, YardSpot>();

function hash01(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return ((h >>> 0) % 10000) / 10000;
}

/** The work spot of this kind in this village. Recomputed only when the village's building count changes. */
export function yardSpot(v: Pick<VillageState, 'id' | 'center' | 'buildings'>, kind: YardKind, wet?: (x: number, z: number) => boolean): YardSpot {
  const key = `${v.id}|${kind}|${Math.round(v.center.x)},${Math.round(v.center.z)}|${v.buildings.length}|${wet ? 1 : 0}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const a0 = hash01(v.id) * Math.PI * 2 + KIND_TURN[kind];
  let best: YardSpot | null = null;
  outer: for (const r of [7.5, 6.5, 9]) {
    for (let k = 0; k < 16; k++) {
      const a = a0 + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 0.35;
      const x = v.center.x + Math.sin(a) * r;
      const z = v.center.z + Math.cos(a) * r;
      if (wet && wet(x, z)) continue;
      if (v.buildings.some((b) => Math.hypot(b.x - x, b.z - z) < CLEAR_M)) continue;
      best = { x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100 };
      break outer;
    }
  }
  const spot = best ?? { x: v.center.x + Math.sin(a0) * 7.5, z: v.center.z + Math.cos(a0) * 7.5 };
  if (cache.size > 512) cache.clear();
  cache.set(key, spot);
  return spot;
}

/** 'yard:tree' → 'tree' (anything else → 'tree', as the sim's yield does). */
export function yardKindOf(target: string | null | undefined): YardKind {
  const k = String(target ?? '').slice(5);
  return k === 'stone' ? 'stone' : k === 'fiber' ? 'fiber' : 'tree';
}
