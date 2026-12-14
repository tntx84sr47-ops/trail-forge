/**
 * GFX-13 (ITEMS/GFX): village caravans become visible. The sim (shared/villages/sim.ts) walks `state.caravans` in a
 * straight line from one village centre to another, carrying 3–20 units of stock; until now they only showed as a
 * square on the minimap. Pure model, without three: which caravans to draw, where the leader walks, what the pack horse
 * carries (as bag rows for the GFX-12 horse load) and what a porter carries.
 */
import { unitWeight } from '@shared/weight.ts';
import { PACK_LOOK } from '../actors/trade-pack-model.ts';

type Cargo = Readonly<Partial<Record<string, number>>>;
export type CaravanLike = { id: string; x: number; z: number; yaw: number; cargo: Cargo; horse: boolean; progress: number };

/** Caravans farther than this from the camera focus are not drawn (the minimap still shows them). */
export const CARAVAN_DRAW_M = 90;
/** At most this many caravans drawn at once (each is a full horse rig + a villager rig). */
export const CARAVAN_DRAW_MAX = 2;
/** The leader walks this far ahead of the horse (m), a little to its left, holding the lead rope. */
export const LEAD_AHEAD = 2.0;
export const LEAD_SIDE = 0.45;

/** The nearest caravans within the draw distance, nearest first, at most `max`. Delivered ones (progress ≥ 1) never. */
export function caravansShown<T extends CaravanLike>(caravans: ReadonlyArray<T> | undefined, fx: number, fz: number, max = CARAVAN_DRAW_MAX, dist = CARAVAN_DRAW_M): T[] {
  return (caravans ?? [])
    .filter((c) => c.progress < 1 && Number.isFinite(c.x) && Number.isFinite(c.z))
    .map((c) => ({ c, d: Math.hypot(c.x - fx, c.z - fz) }))
    .filter((e) => e.d <= dist)
    .sort((a, b) => a.d - b.d || (a.c.id < b.c.id ? -1 : 1))
    .slice(0, max)
    .map((e) => e.c);
}

/** The cargo's biggest kind (ties by key), or null for an empty cargo. */
export function mainCargo(cargo: Cargo): string | null {
  let best: string | null = null;
  for (const [k, v] of Object.entries(cargo)) {
    if (!v || v <= 0 || k === 'coins') continue;
    if (best === null || v > (cargo[best] ?? 0) || (v === cargo[best] && k < best)) best = k;
  }
  return best;
}

/** kg a pack horse carries for `amount` stock units: 10 kg at least, 40 kg (a full saddle load) at most. */
export const caravanKg = (amount: number): number => Math.max(10, Math.min(40, 8 + amount * 1.6));

/**
 * The pack horse's load as bag rows (item ids with a look), heaviest kinds first, sharing the 40 kg between kinds by
 * amount. Coins and unknown kinds are not shown.
 */
export function caravanBag(cargo: Cargo): { id: string; qty: number }[] {
  const rows = Object.entries(cargo).filter(([k, v]) => k !== 'coins' && (v ?? 0) > 0 && PACK_LOOK[k]) as [string, number][];
  const total = rows.reduce((n, [, v]) => n + v, 0);
  if (!total) return [];
  const kg = caravanKg(total);
  return rows.map(([k, v]) => {
    const id = PACK_LOOK[k]!;
    return { id, qty: Math.max(1, Math.round((kg * v) / total / unitWeight(id))) };
  });
}

/** What a porter (a camp caravan, no horse) carries in its arms: the villager rig's own log / rock / sack cargo prop. */
export function porterCargo(cargo: Cargo): 'wood' | 'stone' | 'food' | null {
  const k = mainCargo(cargo);
  if (!k) return null;
  return k === 'wood' ? 'wood' : k === 'stone' ? 'stone' : 'food';
}

/** Where the caravan's people walk. Sim yaw: +z forward (x = sin yaw, z = cos yaw). With a horse, the leader walks ahead-left. */
export function leaderAt(c: Pick<CaravanLike, 'x' | 'z' | 'yaw' | 'horse'>): { x: number; z: number } {
  if (!c.horse) return { x: c.x, z: c.z };
  const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
  // left of the walking direction = (fz, -fx) rotated: right = (cos yaw, -sin yaw) → left = (-cos, sin)
  return { x: c.x + fx * LEAD_AHEAD - fz * LEAD_SIDE, z: c.z + fz * LEAD_AHEAD + fx * LEAD_SIDE };
}
