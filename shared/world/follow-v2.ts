/**
 * T-36 W4b — companions on world v2 follow over land, not through rivers.
 *
 * Jacqueline (shared/jacqueline.ts, not this lane) walks straight at the hero. In v2 create-game calls
 * `jacFollowPre` before her AI tick and `jacFollowPost` after it. When her straight step would cross blocked nav
 * ground (deep water, a cliff), the step is replaced by a step of the same length along a planned route (./path.ts;
 * replanned at most twice a second, when the hero has moved). A soft teleport behind the hero that lands in water is
 * moved to the nearest dry, passable spot. Tamed horses that were called up next to the player get the same check
 * (`keepHorsesOnLand`): the whistle never puts a horse in the lake.
 * v1 never calls these. No allocation per step apart from a replan.
 */
import type { GameState } from '../types.ts';
import type { HeightContext } from '../terrain.ts';
import { findPath, navPassable, type P2 } from './path.ts';

export const FOLLOW_REPLAN_SEC = 0.5;
/** The hero has to move this far from the planned goal before a new plan. */
export const FOLLOW_REPLAN_MOVE = 6;
const FOLLOW_MARGIN = 60;
const FOLLOW_MAX_EXPAND = 20000;
/** A jump longer than this in one AI tick is the soft teleport, not a walk. */
const TELEPORT_JUMP = 8;

interface Route {
  pts: P2[] | null;
  i: number;
  gx: number;
  gz: number;
  t: number;
}
const routes = new WeakMap<object, Route>();
const PRE = { x: 0, z: 0 };

/** Straight segment over passable nav cells (2 m samples; cells are cached). */
export function lineClear(c: HeightContext, ax: number, az: number, bx: number, bz: number): boolean {
  const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 2);
  for (let s = 1; s <= n; s++) if (!navPassable(c, ax + ((bx - ax) * s) / n, az + ((bz - az) * s) / n)) return false;
  return true;
}

/** Nearest passable spot to (x, z): rings of 1.5 m out to 30 m, deterministic; (x, z) itself when nothing is found. */
export function nearestPassable(c: HeightContext, x: number, z: number): P2 {
  if (navPassable(c, x, z)) return { x, z };
  for (let r = 1.5; r <= 30; r += 1.5) {
    const n = Math.max(8, Math.round(r * 4));
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const px = x + Math.sin(a) * r;
      const pz = z + Math.cos(a) * r;
      if (navPassable(c, px, pz)) return { x: px, z: pz };
    }
  }
  return { x, z };
}

/** Before Jacqueline's AI tick: where she stands (null when she is not an AI follower). */
export function jacFollowPre(state: GameState): { x: number; z: number } | null {
  const j = state.companions?.jacqueline; // J1: the predefined companion may be absent (owner 2026-12-06)
  if (!j || j.controller !== 'ai' || j.mode !== 'follow') return null;
  PRE.x = j.x;
  PRE.z = j.z;
  return PRE;
}

/** After Jacqueline's AI tick: keep her step on land (route around water and cliffs). */
export function jacFollowPost(
  state: GameState,
  pre: { x: number; z: number },
  dt: number,
  c: HeightContext,
  heightAt: (x: number, z: number) => number,
): void {
  const j = state.companions?.jacqueline;
  const p = state.player;
  if (!j || j.controller !== 'ai' || j.mountedBehind || p.inWater || p.mounted) return;
  let r = routes.get(j);
  if (!r) {
    r = { pts: null, i: 1, gx: 0, gz: 0, t: 0 };
    routes.set(j, r);
  }
  r.t += dt;
  const moved = Math.hypot(j.x - pre.x, j.z - pre.z);
  if (moved < 1e-6) return;
  if (moved > TELEPORT_JUMP) {
    if (!navPassable(c, j.x, j.z)) {
      const q = nearestPassable(c, j.x, j.z);
      j.x = q.x;
      j.z = q.z;
      j.y = heightAt(q.x, q.z);
    }
    r.pts = null;
    return;
  }
  const hx = p.position.x;
  const hz = p.position.z;
  if (lineClear(c, pre.x, pre.z, hx, hz)) {
    r.pts = null;
    return;
  }
  if (!r.pts || (r.t >= FOLLOW_REPLAN_SEC && Math.hypot(hx - r.gx, hz - r.gz) > FOLLOW_REPLAN_MOVE)) {
    const res = findPath(c, pre, { x: hx, z: hz }, { margin: FOLLOW_MARGIN, maxExpand: FOLLOW_MAX_EXPAND });
    r.pts = res.ok === true ? res.points : res.ok === false && res.partial.length > 1 ? res.partial : null;
    r.i = 1;
    r.gx = hx;
    r.gz = hz;
    r.t = 0;
  }
  const pts = r.pts;
  if (!pts) {
    // no way over land right now: wait on the bank (the soft teleport at 30 m brings her back to the hero)
    j.x = pre.x;
    j.z = pre.z;
    j.anim = 'idle';
    return;
  }
  while (r.i < pts.length - 1 && Math.hypot(pts[r.i]!.x - pre.x, pts[r.i]!.z - pre.z) < 1.2) r.i++;
  const w = pts[r.i]!;
  const dx = w.x - pre.x;
  const dz = w.z - pre.z;
  const d = Math.hypot(dx, dz) || 1;
  const step = Math.min(moved, d);
  j.x = pre.x + (dx / d) * step;
  j.z = pre.z + (dz / d) * step;
  j.y = heightAt(j.x, j.z);
  j.yaw = Math.atan2(dx, dz);
}

/** Tamed, unmounted horses right next to the player (just called or whistled) never stand in water or on a cliff. */
export function keepHorsesOnLand(state: GameState, c: HeightContext, heightAt: (x: number, z: number) => number): void {
  const pp = state.player.position;
  for (const h of state.horses) {
    if (!h.tamed || h.mounted) continue;
    if (Math.abs(h.x - pp.x) > 8 || Math.abs(h.z - pp.z) > 8 || navPassable(c, h.x, h.z)) continue;
    const q = nearestPassable(c, h.x, h.z);
    h.x = q.x;
    h.z = q.z;
    h.y = heightAt(q.x, q.z);
  }
}
