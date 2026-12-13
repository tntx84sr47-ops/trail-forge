/**
 * LIVEOPS UNDERGROWTH-BUDGET (docs/perf/HERO-TRIS-2026-12-13.md §2, proposal 2): the camp undergrowth
 * (terrain.ts createUndergrowth) is capped by COUNT only. Its ChatGPT plants are heavy: shrub 88, fern 192 and flower
 * 32 tris. At high, 520 bushes + 220 ferns + 1050 flowers are 121.6k tris, plus the bushes' shadow pass. On the phone
 * path that is 143k of a 923k camp frame; SwiftShader builds the undergrowth at 'low', so no gate ever saw it.
 * Here the instances of all sets together are kept until a per-quality triangle budget:
 * - the nearest NEAR_SHARE of the budget keeps full density around the camp;
 * - the rest is spread evenly (error diffusion) over the farther instances, so the far ring thins out instead of ending
 *   at a hard edge.
 * Instances are rewritten nearest-first, and `count` is lowered. `?ugbudget=0` switches it off for an A/B.
 * Pure: no three.js import (root tests import it); meshes are duck-typed InstancedMesh.
 */
export type UndergrowthTier = 'low' | 'medium' | 'high' | 'ultra';

/** Triangles for bushes + ferns + flowers together. Low (9.4k) is never trimmed. */
export const UNDERGROWTH_TRI_BUDGET: Record<UndergrowthTier, number> = { low: Infinity, medium: 40_000, high: 60_000, ultra: 120_000 };
/** Share of the budget kept at full density nearest the camp. */
export const NEAR_SHARE = 0.6;

export type Inst = { set: number; i: number; d: number; tris: number };

/** Which instances to keep: the nearest-first prefix up to NEAR_SHARE·budget, then an even share of the rest. */
export function pickWithinTris(items: readonly Inst[], budget: number): Inst[] {
  const sorted = [...items].sort((a, b) => a.d - b.d);
  const total = sorted.reduce((s, x) => s + x.tris, 0);
  if (total <= budget) return sorted;
  const kept: Inst[] = [];
  let acc = 0;
  let k = 0;
  for (; k < sorted.length; k++) {
    if (acc + sorted[k]!.tris > budget * NEAR_SHARE) break;
    acc += sorted[k]!.tris;
    kept.push(sorted[k]!);
  }
  const rest = sorted.slice(k);
  const restTris = rest.reduce((s, x) => s + x.tris, 0);
  const left = budget - acc;
  if (left <= 0 || restTris <= 0) return kept;
  const f = left / restTris; // keep this share of the far tail's triangles, spread evenly: error diffusion over the tail
  const credit = new Map<number, number>(); // per set, so heavy ferns are not starved by light flowers
  for (const x of rest) {
    const c = (credit.get(x.set) ?? 0) + x.tris * f;
    if (c >= x.tris && acc + x.tris <= budget) {
      kept.push(x);
      acc += x.tris;
      credit.set(x.set, c - x.tris);
    } else credit.set(x.set, c);
  }
  return kept;
}

type Mesh = {
  count: number;
  geometry: { getAttribute(name: 'position'): { count: number }; index?: { count: number } | null };
  instanceMatrix: { array: ArrayLike<number> & { [i: number]: number }; needsUpdate: boolean };
};

const budgetOff = (): boolean => {
  try {
    return typeof location !== 'undefined' && new URLSearchParams(location.search).get('ugbudget') === '0';
  } catch {
    return false;
  }
};

/** Hook for createUndergrowth: trims the instanced sets to the quality's triangle budget, nearest to (cx, cz) first. */
export function budgetUndergrowth(meshes: readonly Mesh[], cx: number, cz: number, quality: string): { before: number; after: number } {
  const trisOf = (m: Mesh) => Math.round((m.geometry.index ? m.geometry.index.count : m.geometry.getAttribute('position').count) / 3);
  const items: Inst[] = [];
  meshes.forEach((m, set) => {
    const a = m.instanceMatrix.array;
    const t = trisOf(m);
    for (let i = 0; i < m.count; i++) items.push({ set, i, d: Math.hypot(a[i * 16 + 12]! - cx, a[i * 16 + 14]! - cz), tris: t });
  });
  const before = items.reduce((s, x) => s + x.tris, 0);
  const budget = UNDERGROWTH_TRI_BUDGET[quality as UndergrowthTier] ?? UNDERGROWTH_TRI_BUDGET.medium;
  if (budgetOff() || before <= budget) return { before, after: before };
  const kept = pickWithinTris(items, budget).sort((a, b) => a.d - b.d);
  meshes.forEach((m, set) => {
    const a = m.instanceMatrix.array;
    const src = Array.from({ length: m.count * 16 }, (_, j) => a[j]!);
    let n = 0;
    for (const x of kept) {
      if (x.set !== set) continue;
      for (let j = 0; j < 16; j++) a[n * 16 + j] = src[x.i * 16 + j]!;
      n++;
    }
    m.count = n;
    m.instanceMatrix.needsUpdate = true;
  });
  return { before, after: kept.reduce((s, x) => s + x.tris, 0) };
}
