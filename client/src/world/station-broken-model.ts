/**
 * GFX-42b (ITEMS/GFX): a broken workbench says so. A station worn to 0 (repair.ts `sdur`) blocks crafting until it is
 * mended by hand (`repairItem {build}`). GFX-42a draws broken-out holes on it; this layer adds what a family member would
 * notice from across the camp: a red repair tag hanging from the front edge of the top (the same red cloth tag the home
 * rack hangs on broken tools, GFX-37), the front board of the top split off and leaning against the legs, and a few
 * splinters on the ground. A repair clears it all at once. Pure model, without three.
 */
import type { PlacedBuild } from '@shared/types.ts';
import { BUILDABLES } from '@shared/data.ts';
import { isStation, stationDur } from '@shared/repair.ts';
import { seedOf } from './build-damage-model.ts';

/** Broken benches drawn at once (the nearest). */
export const BROKEN_MAX = 6;
/** Wood pieces per bench: the split-off board and its splinters. */
export const SPLINTERS = 4;

/** A box piece in bench-local metres (origin on the ground under the bench centre, front = +z), rotation XYZ, size. */
export type BrokenPiece = { x: number; y: number; z: number; rx: number; ry: number; rz: number; sx: number; sy: number; sz: number };
export type BrokenLook = { tag: { x: number; y: number; z: number }; wood: BrokenPiece[] };

/** A finished player workbench worn to 0. */
export function isBrokenStation(b: PlacedBuild): boolean {
  return isStation(b) && !b.native && !b.villageBuildingType && (!b.stage || b.stage === 'done') && stationDur(b) <= 0;
}

/** The nearest broken benches within `near` metres, at most BROKEN_MAX. */
export function brokenNear(builds: ReadonlyArray<PlacedBuild> | undefined, focus: { x: number; z: number }, near: number): PlacedBuild[] {
  const out: { b: PlacedBuild; d: number }[] = [];
  for (const b of builds ?? []) {
    if (!isBrokenStation(b)) continue;
    const d = Math.hypot(b.x - focus.x, b.z - focus.z);
    if (d < near) out.push({ b, d });
  }
  out.sort((a, c) => a.d - c.d || a.b.uid.localeCompare(c.b.uid));
  return out.slice(0, BROKEN_MAX).map((o) => o.b);
}

/** The broken look of one bench, fixed per uid (the splinters lie where they fell). */
export function brokenLook(b: PlacedBuild): BrokenLook | null {
  const def = BUILDABLES.find((d) => d.id === b.id);
  if (!def) return null;
  const [w, h, d] = def.size as [number, number, number];
  const s = seedOf(b.uid);
  const r = (k: number) => ((s >>> (k * 3)) & 7) / 7; // 0..1, a few stable bits per use
  // A board split off the top, leaning against the front legs (their front face at 0.41 d), slightly askew. Its long
  // axis (local z) runs from its foot on the ground before the bench up and back to the legs.
  const len = h * 0.62, bw = w * 0.3, bt = 0.035;
  const lean = 1.05 + r(0) * 0.15; // from the ground, about 60–69°
  const legZ = d * 0.41 + bt / 2;
  const board: BrokenPiece = {
    x: (r(1) - 0.5) * w * 0.25, y: (Math.sin(lean) * len) / 2, z: legZ + (Math.cos(lean) * len) / 2,
    rx: lean, ry: (r(2) - 0.5) * 0.2, rz: (r(3) - 0.5) * 0.1, sx: bw, sy: bt, sz: len,
  };
  const wood: BrokenPiece[] = [board];
  for (let i = 0; i < SPLINTERS - 1; i++) {
    const a = (i / (SPLINTERS - 1)) * 2.2 - 1.1 + (r(4 + i) - 0.5) * 0.4;
    const dist = d / 2 + 0.3 + r(7 + i) * 0.25;
    wood.push({ x: Math.sin(a) * dist * 0.9, y: 0.012, z: Math.cos(a) * dist, rx: 0, ry: a + r(8 + i) * 1.5, rz: 0, sx: 0.022, sy: 0.018, sz: 0.14 + r(5 + i) * 0.1 });
  }
  // The tag hangs from the top's front edge, off-centre, away from the board.
  const tag = { x: board.x > 0 ? -w * 0.3 : w * 0.3, y: h, z: d / 2 + 0.005 };
  return { tag, wood };
}

export function brokenKey(list: ReadonlyArray<PlacedBuild>): string {
  return list.map((b) => `${b.uid}@${b.x.toFixed(2)},${b.y.toFixed(2)},${b.z.toFixed(2)},${b.rot.toFixed(2)},${b.id}`).join('|');
}
