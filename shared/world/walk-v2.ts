/**
 * T-36 W4 — path following for child-mode tap-to-walk on world v2.
 *
 * create-game keeps its K5 walk loop (it steers toward `walkTarget.x/z` and stops on arrival, a stick push, a panel
 * or a 25 s timeout). In v2 this module plans a route once (roads, bridges, around water and cliffs: ./path.ts) and
 * each step moves `walkTarget.x/z` to the next waypoint, so the existing loop follows the route. Progress resets the
 * loop's timer; no progress for STUCK_SEC repaths from where the walker stands, up to MAX_REPATH times, then gives up.
 * The plan lives in a WeakMap keyed by the walkTarget object (not saved; a loaded walk replans from its last point).
 * No allocation per step once planned.
 */
import type { HeightContext } from '../terrain.ts';
import { findPath, type P2 } from './path.ts';

/** Waypoints closer than this are passed (the last one is the real goal: the K5 loop stops at 0.7 m). */
export const WAYPOINT_R = 1.6;
export const STUCK_SEC = 2.5;
export const MAX_REPATH = 3;
/** Search box margin for a tap-to-walk route (taps reach ~140 m). */
export const WALK_MARGIN = 90;
const WALK_MAX_EXPAND = 40000;

export interface WalkTarget {
  x: number;
  z: number;
  t: number;
}
interface Plan {
  pts: P2[];
  i: number;
  gx: number;
  gz: number;
  best: number;
  stuck: number;
  repaths: number;
}

const plans = new WeakMap<WalkTarget, Plan>();

function plan(c: HeightContext, from: P2, gx: number, gz: number): P2[] {
  const r = findPath(c, from, { x: gx, z: gz }, { margin: WALK_MARGIN, maxExpand: WALK_MAX_EXPAND });
  if (r.ok === true) return r.points;
  // as far as the ground allows (a tap on the lake walks the child to its shore, not into it)
  const part = r.ok === false ? r.partial : [];
  return part.length > 1 ? part : [{ x: from.x, z: from.z }];
}

/** The plan of a walk (tests and the client's route line). */
export function walkRoute(wt: WalkTarget): readonly P2[] | null {
  return plans.get(wt)?.pts ?? null;
}

/** One step: plan on first use, pass waypoints, write the current one into `wt.x/z`, repath when stuck. */
export function walkPathTick(wt: WalkTarget, pos: { x: number; z: number }, dt: number, c: HeightContext): void {
  let p = plans.get(wt);
  if (!p) {
    const pts = plan(c, pos, wt.x, wt.z);
    p = { pts, i: 1, gx: wt.x, gz: wt.z, best: Infinity, stuck: 0, repaths: 0 };
    plans.set(wt, p);
  }
  const pts = p.pts;
  if (pts.length < 2) {
    // nowhere to go: end the walk through the K5 loop's own timeout
    wt.t = 1e9;
    return;
  }
  while (p.i < pts.length - 1 && Math.hypot(pts[p.i]!.x - pos.x, pts[p.i]!.z - pos.z) < WAYPOINT_R) {
    p.i++;
    p.best = Infinity;
  }
  const w = pts[p.i]!;
  wt.x = w.x;
  wt.z = w.z;
  const d = Math.hypot(w.x - pos.x, w.z - pos.z);
  if (d < p.best - 0.25) {
    p.best = d;
    p.stuck = 0;
    wt.t = 0;
    return;
  }
  p.stuck += dt;
  if (p.stuck < STUCK_SEC) return;
  if (p.repaths >= MAX_REPATH) {
    wt.t = 1e9;
    return;
  }
  p.repaths++;
  p.pts = plan(c, pos, p.gx, p.gz);
  p.i = 1;
  p.best = Infinity;
  p.stuck = 0;
}
