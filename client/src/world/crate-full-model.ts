/**
 * GFX-39 (ITEMS/GFX): a full crate shows it. A crate with no free slot (its rows vs slotsOf, the same cap containerPut
 * answers "full" with) looked like any other; the family only learned it from a toast. Now goods lean against it and lie
 * spilled on the ground in front of it — its own biggest stacks, in the GFX-7 shapes and colours — so the box that needs
 * a neighbour is plain to see. Pure model, without three: which crates are full and a fixed spill layout per crate.
 */
import type { PlacedBuild } from '@shared/types.ts';
import { contentsOf, isContainer, slotsOf } from '@shared/container.ts';
import { lookOf, type GoodsShape } from './store-goods-model.ts';

type Stack = { id: string; qty: number };
/** One spilled piece in crate-local metres (y up from the ground), yaw `ry`, tilt `rz` (leaning or lying). */
export type SpillPiece = { shape: GoodsShape; color: number; x: number; y: number; z: number; ry: number; rz: number };

/** Pieces around one full crate, and full crates drawn at once (the nearest ones). */
export const SPILL_PIECES = 9;
export const SPILL_CRATES = 3;
/** Goods without a GFX-7 look (tools, gear …) spill as a plain burlap sack. */
const SACK = 0xb59e74;

export function isFull(b: PlacedBuild): boolean {
  return isContainer(b) && contentsOf(b).length >= slotsOf(b);
}

/** Small integer hash of a string (stable spill per crate). */
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * The spill for a full crate: its biggest stacks, two leaning against the front, the rest lying in a fan before it (front
 * = crate-local +z), and one at each side. Same crate + same top stacks → the same spill.
 */
export function spillLayout(uid: string, rows: ReadonlyArray<Stack>): SpillPiece[] {
  const top = [...rows].filter((r) => r && typeof r.id === 'string').sort((a, b) => (b.qty || 0) - (a.qty || 0) || a.id.localeCompare(b.id)).slice(0, 4);
  if (!top.length) return [];
  let h = hash(uid);
  const rnd = () => ((h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0) % 1000) / 1000;
  const out: SpillPiece[] = [];
  for (let i = 0; i < SPILL_PIECES; i++) {
    const r = top[i % top.length]!;
    const [shape, color] = lookOf(r.id) ?? (['sack', SACK] as [GoodsShape, number]);
    if (i < 2) {
      // Leaning against the front, tilted back onto the crate.
      out.push({ shape, color, x: (i ? 0.22 : -0.2) + (rnd() - 0.5) * 0.06, y: 0.2, z: 0.5, ry: (rnd() - 0.5) * 0.4, rz: (i ? -1 : 1) * (0.35 + rnd() * 0.2) });
    } else if (i < 7) {
      // Lying in a fan before it.
      const a = ((i - 2) / 4 - 0.5) * 1.6 + (rnd() - 0.5) * 0.2;
      const d = 0.72 + rnd() * 0.3;
      out.push({ shape, color, x: Math.sin(a) * d, y: 0.06, z: Math.cos(a) * d, ry: rnd() * Math.PI * 2, rz: 0 });
    } else {
      // One against each side.
      const sx = i === 7 ? -1 : 1;
      out.push({ shape, color, x: sx * 0.62, y: 0.1, z: (rnd() - 0.3) * 0.3, ry: Math.PI / 2 + (rnd() - 0.5) * 0.5, rz: 0 });
    }
  }
  return out;
}

/** Change key: crate, place and the stacks that spill. */
export function spillKey(b: Pick<PlacedBuild, 'uid' | 'x' | 'z' | 'rot'>, rows: ReadonlyArray<Stack>): string {
  const top = [...rows].sort((a, c) => (c.qty || 0) - (a.qty || 0) || a.id.localeCompare(c.id)).slice(0, 4);
  return `${b.uid}@${b.x.toFixed(2)},${b.z.toFixed(2)},${b.rot.toFixed(2)}=${top.map((r) => r.id).join('+')}`;
}
