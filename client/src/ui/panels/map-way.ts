/**
 * WORLD MAP-REAL-35/36: ways on the HUD minimap. The way back to our cart (blue, MAP-REAL-34/35) and the quest goal's
 * W4c trail route (gold, MAP-REAL-36) drawn in the round minimap's heading-up frame, so the family can follow them
 * without opening the big map. Pure: the route planner is passed in; no three.js, so root tests can import it.
 */
type P = { x: number; z: number };
export interface WayInk { under: string; over: string }
export const CART_INK: WayInk = { under: 'rgba(235,244,255,0.85)', over: '#2f6fd0' };
export const GOAL_INK: WayInk = { under: 'rgba(255,248,220,0.85)', over: '#d9a400' }; // the big map's goal route colours

/** MAP-REAL-35: the way in the HUD minimap's heading-up frame (hud.ts basis:
 *  screen = centre + scale · (−dx·cos + dz·sin, −(dx·sin + dz·cos)), scale = 0.46·w / range). */
export function minimapWayPts(pts: readonly P[] | null, px: number, pz: number, yaw: number, range: number, w: number): { x: number; y: number }[] {
  if (!pts || pts.length < 2) return [];
  const sc = (w * 0.46) / range, cos = Math.cos(yaw), sin = Math.sin(yaw);
  return pts.map((q) => {
    const dx = q.x - px, dz = q.z - pz;
    return { x: w / 2 + sc * (-dx * cos + dz * sin), y: w / 2 - sc * (dx * sin + dz * cos) };
  });
}

/** MAP-REAL-35 (-36: any ink): draw a way on the minimap disc (clipped to it); returns how many of its points fall inside. */
export function drawMinimapWay(ctx: CanvasRenderingContext2D, sp: readonly { x: number; y: number }[], w: number, ink: WayInk = CART_INK): number {
  if (sp.length < 2) return 0;
  const R = w * 0.46;
  const inside = sp.filter((q) => Math.hypot(q.x - w / 2, q.y - w / 2) <= R).length;
  ctx.save();
  ctx.beginPath();
  ctx.arc(w / 2, w / 2, R, 0, Math.PI * 2);
  ctx.clip();
  ctx.setLineDash([4, 3]);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  sp.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
  ctx.strokeStyle = ink.under;
  ctx.lineWidth = 3.5;
  ctx.stroke();
  ctx.strokeStyle = ink.over;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.restore();
  return inside;
}

/** MAP-REAL-36: re-plan a way only when you left it — farther than this from its line (planning costs ~1–20 ms). */
export const OFF_WAY = 20;

/** Where you are along a way: the distance to its line and the metres still ahead from the nearest point on it. */
export function wayProgress(pts: readonly P[], me: P): { off: number; left: number } {
  if (pts.length < 2) return { off: pts.length ? Math.hypot(pts[0]!.x - me.x, pts[0]!.z - me.z) : 0, left: 0 };
  let best = Infinity, bi = 0, bt = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!, b = pts[i]!;
    const vx = b.x - a.x, vz = b.z - a.z, L2 = vx * vx + vz * vz;
    const t = L2 > 0 ? Math.max(0, Math.min(1, ((me.x - a.x) * vx + (me.z - a.z) * vz) / L2)) : 0;
    const d = Math.hypot(a.x + vx * t - me.x, a.z + vz * t - me.z);
    if (d < best) { best = d; bi = i; bt = t; }
  }
  const a = pts[bi - 1]!, b = pts[bi]!;
  let left = Math.hypot(b.x - a.x, b.z - a.z) * (1 - bt);
  for (let i = bi + 1; i < pts.length; i++) left += Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.z - pts[i - 1]!.z);
  return { off: best, left };
}

/* ==== MAP-REAL-36 «the goal route on the minimap» ==== */
export interface GoalWay { pts: P[] | null; gx: number; gz: number; px: number; pz: number; ms?: number }
export const goalWay: GoalWay = { pts: null, gx: 0, gz: 0, px: 0, pz: 0, ms: 0 };
/** Closer than this to the goal, the minimap drops its route (the goal ring is right there). */
export const GOAL_NEAR = 8;

/** Keep the goal route current: plan it when the goal changed or you left the route (OFF_WAY); drop it with no goal or at the goal.
 *  Returns true when it was (re)planned this call. */
export function updateGoalWay(way: GoalWay, me: P, goal: P | null | undefined, route: (a: P, b: P) => P[] | null): boolean {
  if (!goal || Math.hypot(goal.x - me.x, goal.z - me.z) <= GOAL_NEAR) {
    way.pts = null;
    return false;
  }
  const stale = !way.pts || way.gx !== goal.x || way.gz !== goal.z || wayProgress(way.pts, me).off > OFF_WAY;
  if (!stale) return false;
  const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
  way.pts = route({ x: me.x, z: me.z }, { x: goal.x, z: goal.z });
  way.ms = typeof performance !== 'undefined' ? performance.now() - t0 : 0; // MAP-REAL-37: the big map shows the plan time
  way.gx = goal.x;
  way.gz = goal.z;
  way.px = me.x;
  way.pz = me.z;
  return true;
}

/** MAP-REAL-37: the goal label on the big map — «📜 Goal · 420 m» (metres still ahead by trail, from 20 m, rounded to 10);
 *  a toddler keeps the icon and the word alone. */
export function goalLabel(icon: string, ru: boolean, left?: number, toddler = false): string {
  const base = `${icon} ${ru ? 'Цель' : 'Goal'}`;
  if (toddler || left === undefined || !(left >= 20)) return base;
  return `${base} · ${Math.round(left / 10) * 10} ${ru ? 'м' : 'm'}`;
}

if (typeof window !== 'undefined') (window as unknown as { __tfGoalWay?: unknown }).__tfGoalWay = goalWay;
