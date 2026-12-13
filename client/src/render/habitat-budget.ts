/**
 * LIVEOPS PERF-HABITAT-BUDGET (docs/perf/PERF-ATTRIB-2026-12-13.md): habitat-live plants are capped by COUNT only
 * (habitat-art-data LIMITS), but the kinds differ 10x in triangles (bunchgrass 63, sapling 318). Near the forest the
 * 760 high-quality plants were 184.6k triangles — more than the rest of the frame. Here the plants (already sorted
 * nearest-first by habitatPatch) are kept until a per-quality triangle budget, so only the far tail thins out; the near
 * undergrowth stays as dense as before. `?habbudget=0` switches it off for an A/B.
 * Pure: no three.js import (root tests import it); the geometry factory comes from the caller.
 */
export type HabitatTier = 'low' | 'medium' | 'high' | 'ultra';

/** Triangles per quality for all habitat plants together (low draws none: HabitatLive is off on Low). */
export const HABITAT_TRI_BUDGET: Record<HabitatTier, number> = { low: 20_000, medium: 40_000, high: 60_000, ultra: 120_000 };

type Geo = { getAttribute(name: 'position'): { count: number }; index?: { count: number } | null; dispose?(): void };
const trisCache = new Map<string, number>();

/** Triangles of one plant of `kind` (counted once per kind, the counting geometry is disposed). */
export function plantTris(kind: string, make: (kind: never) => Geo): number {
  let n = trisCache.get(kind);
  if (n === undefined) {
    const g = make(kind as never);
    n = Math.round((g.index ? g.index.count : g.getAttribute('position').count) / 3);
    g.dispose?.();
    trisCache.set(kind, n);
  }
  return n;
}

/** The nearest-first prefix of `points` that fits in `budget` triangles. */
export function keepWithinTris<T extends { kind: string }>(points: readonly T[], trisOf: (kind: string) => number, budget: number): T[] {
  let acc = 0;
  let n = 0;
  for (const p of points) {
    const t = trisOf(p.kind);
    if (acc + t > budget) break;
    acc += t;
    n++;
  }
  return n === points.length ? (points as T[]) : points.slice(0, n);
}

const budgetOff = (): boolean => {
  try {
    return typeof location !== 'undefined' && new URLSearchParams(location.search).get('habbudget') === '0';
  } catch {
    return false;
  }
};

/**
 * GFX-CAMPFIRE-FX: ground that must stay bare — today the home campfire pit, where a bunchgrass tuft grew straight
 * out of the flames. Circles in world metres; plants whose root is inside one are dropped at the next rebuild.
 */
const keepOut: { x: number; z: number; r: number }[] = [];
export function addHabitatKeepOut(x: number, z: number, r: number): void {
  if (!keepOut.some((k) => k.x === x && k.z === z)) keepOut.push({ x, z, r });
}
export function outsideKeepOut(p: { x?: number; z?: number }): boolean {
  if (p.x === undefined || p.z === undefined) return true;
  for (const k of keepOut) if ((p.x - k.x) ** 2 + (p.z - k.z) ** 2 < k.r * k.r) return false;
  return true;
}

/** Hook for HabitatArtView.rebuild: drops plants in bare zones, then trims the patch to the quality's triangle budget. */
export function budgetPoints<T extends { kind: string; x?: number; z?: number }>(points: T[], quality: string | undefined, make: (kind: never) => Geo): T[] {
  if (keepOut.length) points = points.filter(outsideKeepOut);
  if (budgetOff()) return points;
  const budget = HABITAT_TRI_BUDGET[(quality ?? 'medium') as HabitatTier] ?? HABITAT_TRI_BUDGET.medium;
  return keepWithinTris(points, (k) => plantTris(k, make), budget);
}
