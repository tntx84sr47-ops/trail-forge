/**
 * WORLD MAP-REAL-32 «weather on the roads»: how wet the cart roads are, from the weather the world has had. Rain soaks a
 * beaten road within half a minute, a storm fully; afterwards it dries slowly over a few minutes (a dirt road stays muddy
 * after the shower has passed). Client-only, no save: the value starts dry on load and follows the weather from there.
 * The big map draws the cart roads darker and wetter with puddle glints; a cart's card says «muddy road».
 */

/** How wet each weather makes a road in the end (0 dry … 1 soaked). */
export const WET_TARGET: Readonly<Record<string, number>> = { clear: 0, fog: 0.15, rain: 0.75, storm: 1 };
/** Seconds to soak in (fast) and to dry out (slow). */
export const SOAK_TAU = 20;
export const DRY_TAU = 240;

/** One step of the wetness: eases toward the weather's target, quickly up, slowly down. */
export function roadWetStep(w: number, weather: string, dt: number): number {
  const target = WET_TARGET[weather] ?? 0;
  const tau = target > w ? SOAK_TAU : DRY_TAU;
  const k = 1 - Math.exp(-Math.max(0, dt) / tau);
  return Math.min(1, Math.max(0, w + (target - w) * k));
}

/** 0 dry · 1 damp · 2 muddy · 3 soaked — steps the map redraws on (so it does not redraw every frame). */
export function wetLevel(w: number): 0 | 1 | 2 | 3 {
  return w < 0.2 ? 0 : w < 0.45 ? 1 : w < 0.75 ? 2 : 3;
}

const DRY_BAND = [112, 82, 46], WET_BAND = [70, 50, 30];
const DRY_TOP = [214, 184, 132], WET_TOP = [128, 104, 74];
const mix = (a: number[], b: number[], t: number) => a.map((v, i) => Math.round(v + (b[i]! - v) * t));

/** The cart-road band and top colours at this wetness level. */
export function mudColours(level: number): { band: string; top: string } {
  const t = Math.min(1, Math.max(0, level / 3));
  const [br, bg, bb] = mix(DRY_BAND, WET_BAND, t);
  const [tr, tg, tb] = mix(DRY_TOP, WET_TOP, t);
  return { band: `rgba(${br},${bg},${bb},.85)`, top: `rgba(${tr},${tg},${tb},.95)` };
}

/** Puddle glints along a road polyline (page points), one every `gap` px, nudged off the centre line; level ≥ 2 only. */
export function puddleSpots(pts: readonly { x: number; y: number }[], level: number, gap = 22): { x: number; y: number }[] {
  if (level < 2) return [];
  const out: { x: number; y: number }[] = [];
  let run = gap / 2;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!, b = pts[i]!;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    while (run <= len) {
      const t = run / len;
      const side = out.length % 2 ? 1 : -1; // in the ruts, left and right
      const nx = -(b.y - a.y) / (len || 1), ny = (b.x - a.x) / (len || 1);
      out.push({ x: a.x + (b.x - a.x) * t + nx * side * 1.2, y: a.y + (b.y - a.y) * t + ny * side * 1.2 });
      run += level === 3 ? gap * 0.6 : gap;
    }
    run -= len;
  }
  return out;
}

/** The session's wetness (client only), advanced by the map and the cards. */
export const roadWet = { w: 0, last: 0 };
export function trackRoadWet(weather: string, nowSec: number): number {
  const dt = roadWet.last ? Math.min(60, nowSec - roadWet.last) : 0;
  roadWet.last = nowSec;
  roadWet.w = roadWetStep(roadWet.w, weather, dt);
  return roadWet.w;
}

if (typeof window !== 'undefined') (window as unknown as { __tfRoadWet?: unknown }).__tfRoadWet = roadWet;
