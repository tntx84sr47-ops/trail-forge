/**
 * WORLD W33 (S-7a91b78): where a tree is about to fall — a ground strip the child / toddler profiles see.
 *
 * A felled tree (W-C1, logs.ts fellTree) always tips away from whoever cut it and lies about its own length (plus
 * crown) from the stump. So the zone can be shown before the last chop: a tree with a third or less of its wood left
 * and someone working at it (within reach) falls away from that person. While it falls (log phase 'fall') the strip
 * follows the real log. Nobody is ever hurt by a log (non-violent rule); this teaches "stand aside when Dad chops".
 * Pure: reads the state, decides nothing in the sim. The client draws the strips (client/src/physics/fall-warn-render.ts).
 */
import type { GameState } from '../types.ts';
import { logSize } from './logs.ts';

/** A tree with this share of its wood or less left is about to fall. */
export const FALL_WARN_SHARE = 0.34;
/** Someone this close to a tree is the one cutting it (gather reach is about 3 m). */
export const FALL_WARN_CUTTER_M = 4;
/** Zones farther than this from the viewer are not drawn. */
export const FALL_WARN_VIEW_M = 35;
/** The crown reaches past the trunk: the strip is this much longer than the log. */
export const FALL_WARN_CROWN = 1.2;

export interface FallZone {
  /** Tree id ('soon') or log id ('falling'). */
  id: string;
  kind: 'soon' | 'falling';
  /** Stump. */
  sx: number;
  sz: number;
  /** Direction it falls (same convention as FelledLog.yaw: +z at 0). */
  yaw: number;
  /** Strip length from the stump, m. */
  len: number;
}

type P = { x: number; z: number };

/** Everyone who may be chopping: the active player and every other member slice the state holds. */
function cutters(state: GameState): P[] {
  const out: P[] = [state.player.position];
  for (const s of Object.values(state.slices ?? {})) {
    const p = (s as { player?: { position?: P } }).player?.position;
    if (p && p !== state.player.position) out.push(p);
  }
  return out;
}

export function fallZones(state: GameState, viewer: P): FallZone[] {
  const out: FallZone[] = [];
  const near = (x: number, z: number) => Math.hypot(x - viewer.x, z - viewer.z) < FALL_WARN_VIEW_M;
  for (const l of state.logs ?? []) {
    if (l.phase !== 'fall' || !near(l.sx, l.sz)) continue;
    out.push({ id: l.id, kind: 'falling', sx: l.sx, sz: l.sz, yaw: l.yaw, len: l.len * FALL_WARN_CROWN });
  }
  const who = cutters(state);
  for (const r of state.resources) {
    if (r.kind !== 'tree' || !(r.hp > 0) || !(r.maxHp > 0) || r.hp >= r.maxHp || r.hp > r.maxHp * FALL_WARN_SHARE) continue;
    if (!near(r.x, r.z)) continue;
    let best: P | null = null;
    let bd = FALL_WARN_CUTTER_M;
    for (const c of who) {
      const d = Math.hypot(r.x - c.x, r.z - c.z);
      if (d < bd) {
        bd = d;
        best = c;
      }
    }
    if (!best) continue;
    // same direction rule as fellTree: away from the cutter
    let dx = r.x - best.x;
    let dz = r.z - best.z;
    if (Math.hypot(dx, dz) < 1e-3) dz = 1;
    dx = dx || 1e-6;
    out.push({ id: r.id, kind: 'soon', sx: r.x, sz: r.z, yaw: Math.atan2(dx, dz), len: logSize(r.id).len * FALL_WARN_CROWN });
  }
  return out;
}

/** True when (x, z) is inside a zone's strip (half-width w): for tests and an optional "step aside" hint. */
export function inFallZone(z0: FallZone, x: number, z: number, w = 0.9): boolean {
  const ux = Math.sin(z0.yaw);
  const uz = Math.cos(z0.yaw);
  const vx = x - z0.sx;
  const vz = z - z0.sz;
  const along = vx * ux + vz * uz;
  return along >= 0 && along <= z0.len && Math.abs(vx * uz - vz * ux) <= w;
}
