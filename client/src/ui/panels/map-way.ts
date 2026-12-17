/**
 * WORLD MAP-REAL-35/36: ways on the HUD minimap. The way back to our cart (blue, MAP-REAL-34/35) and the quest goal's
 * W4c trail route (gold, MAP-REAL-36) drawn in the round minimap's heading-up frame, so the family can follow them
 * without opening the big map. Pure: the route planner is passed in; no three.js, so root tests can import it.
 */
import { AA_HORSE } from '@shared/horse-aa.ts'; // MAP-REAL-38: the ride multiplier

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

/** MAP-REAL-37: the goal label on the big map — «📜 Goal · 420 m» (metres still ahead by trail, from 20 m, rounded to 10;
 *  MAP-REAL-38: an adult's label adds the travel time);
 *  a toddler keeps the icon and the word alone. */
export function goalLabel(icon: string, ru: boolean, left?: number, toddler = false, travel?: string): string {
  const base = `${icon} ${ru ? 'Цель' : 'Goal'}`;
  if (toddler || left === undefined || !(left >= 20)) return base;
  return `${base} · ${Math.round(left / 10) * 10} ${ru ? 'м' : 'm'}${travel ? ` · ${travel}` : ''}`; // MAP-REAL-38: + «≈ 3 min 🚶»
}

/* ==== MAP-REAL-38 «how long by trail» ====
 * Travel time along the rest of a way at the game's own speeds: an adult walks 3.8 m/s (shared/create-game.ts,
 * kept equal by a test) and rides × AA_HORSE.rideMul; a climb slows you (×(1 − 4·grade), never under 45 %), a gentle
 * descent helps a little (up to +15 %), like the carts' MAP-REAL-27 grade rule. */
export const WALK_SPEED = 3.8;
export const RIDE_SPEED = WALK_SPEED * AA_HORSE.rideMul;
export const CLIMB_MIN = 0.45;
export const DESCENT_MAX = 1.15;

/** The part of a way still ahead of you: from the nearest point on its line to its end. */
export function wayAhead(pts: readonly P[], me: P): P[] {
  if (pts.length < 2) return pts.slice();
  let best = Infinity, bi = 1, bt = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!, b = pts[i]!;
    const vx = b.x - a.x, vz = b.z - a.z, L2 = vx * vx + vz * vz;
    const t = L2 > 0 ? Math.max(0, Math.min(1, ((me.x - a.x) * vx + (me.z - a.z) * vz) / L2)) : 0;
    const d = Math.hypot(a.x + vx * t - me.x, a.z + vz * t - me.z);
    if (d < best) { best = d; bi = i; bt = t; }
  }
  const a = pts[bi - 1]!, b = pts[bi]!;
  return [{ x: a.x + (b.x - a.x) * bt, z: a.z + (b.z - a.z) * bt }, ...pts.slice(bi)];
}

/** Grade factor for one leg: rise / run (positive = uphill). */
export function gradeMul(grade: number): number {
  return grade >= 0 ? Math.max(CLIMB_MIN, 1 - 4 * grade) : Math.min(DESCENT_MAX, 1 - 1.5 * grade);
}

/** Seconds to cover a polyline at `speed` m/s, slowed on climbs when heights are known. */
export function wayTime(pts: readonly P[], speed: number, heightAt?: (x: number, z: number) => number): number {
  let sec = 0;
  let h0 = heightAt && pts.length ? heightAt(pts[0]!.x, pts[0]!.z) : 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!, b = pts[i]!;
    const run = Math.hypot(b.x - a.x, b.z - a.z);
    if (run <= 0) continue;
    const h1 = heightAt ? heightAt(b.x, b.z) : 0;
    sec += run / (speed * gradeMul(heightAt ? (h1 - h0) / run : 0));
    h0 = h1;
  }
  return sec;
}

/** «≈ 3 min» / «≈ 3 мин»; under a minute «< 1 min». */
export function minutesText(sec: number, ru: boolean): string {
  if (sec < 60) return ru ? '< 1 мин' : '< 1 min';
  return `≈ ${Math.round(sec / 60)} ${ru ? 'мин' : 'min'}`;
}

/** The travel part of a card: «≈ 3 min 🚶» or, with a horse, «≈ 3 min 🚶 / ≈ 1 min 🐴». */
export function travelText(foot: number, ride: number | null, ru: boolean): string {
  return `${minutesText(foot, ru)} 🚶${ride !== null ? ` / ${minutesText(ride, ru)} 🐴` : ''}`;
}

/* ==== MAP-REAL-39 «how far, on the minimap» ==== */
/** Who is looking: the map hands over its toddler test at start (the HUD has no profile of its own). */
export const wayView: { toddler: () => boolean } = { toddler: () => false };

/** The minimap readout: «🛒 ≈ 2 min» (adults) / «🛒 180 m» (kids, rounded to 10); a toddler, or under 10 m left: ''. */
export function wayReadout(kind: 'cart' | 'goal', left: number, sec: number, child: boolean, toddler: boolean, ru: boolean): string {
  if (toddler || !(left >= 10)) return '';
  const icon = kind === 'cart' ? '🛒' : '📜';
  return child ? `${icon} ${Math.round(left / 10) * 10} ${ru ? 'м' : 'm'}` : `${icon} ${minutesText(sec, ru)}`;
}

/** Draw the readout as a small cream pill near the bottom of the disc (inside the bronze frame). */
/** MAP-REAL-40: the pill as last drawn, in minimap canvas pixels (all zero when hidden). */
export const readoutBox = { x0: 0, y0: 0, x1: 0, y1: 0 };

export function drawMinimapReadout(ctx: CanvasRenderingContext2D, text: string, w: number): void {
  readoutBox.x0 = readoutBox.y0 = readoutBox.x1 = readoutBox.y1 = 0;
  if (!text) return;
  ctx.save();
  ctx.font = `700 ${Math.max(9, Math.round(w * 0.075))}px system-ui`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const tw = ctx.measureText(text).width;
  const h = Math.max(12, Math.round(w * 0.1));
  const y = w * 0.79;
  ctx.fillStyle = 'rgba(255,248,225,.92)';
  ctx.strokeStyle = '#6b4a24';
  ctx.lineWidth = 1;
  ctx.beginPath();
  Object.assign(readoutBox, { x0: w / 2 - tw / 2 - 5, y0: y - h / 2, x1: w / 2 + tw / 2 + 5, y1: y + h / 2 }); // MAP-REAL-40
  if (ctx.roundRect) ctx.roundRect(w / 2 - tw / 2 - 5, y - h / 2, tw + 10, h, h / 2);
  else ctx.rect(w / 2 - tw / 2 - 5, y - h / 2, tw + 10, h);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#3d2a14';
  ctx.fillText(text, w / 2, y + 0.5);
  ctx.restore();
}

/** MAP-REAL-40: is a tap (in minimap canvas pixels, `pad` = slack round the small pill) on the readout pill? */
export function readoutHit(px: number, py: number, pad: number): boolean {
  const b = readoutBox;
  return b.x1 > b.x0 && px >= b.x0 - pad && px <= b.x1 + pad && py >= b.y0 - pad && py <= b.y1 + pad;
}

if (typeof window !== 'undefined') (window as unknown as { __tfGoalWay?: unknown }).__tfGoalWay = goalWay;
