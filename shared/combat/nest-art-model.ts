/**
 * NEST-ART (COMBAT, claude5) — pure shapes and timing for the Murk nests, spider webs and slug slime (field-render.ts).
 * No three.js. All lengths in metres, angles in radians.
 *
 * Murk nest: NEST_ROOTS dark thorn-roots rise from a ring around a hollow and curl in over a violet heart (a hollow
 * the size of a small fire pit, ~2.6 m across). Burning (b 0..NEST_BURN_SEC) lights the roots from the base up; burnt =
 * an ash ring + charred stubs, then green sprouts come back over SPROUT_SEC (calm: the land heals).
 * Web: a low sheet web on the grass — WEB_RADIALS spokes and WEB_RINGS spiral rings, slightly domed.
 * Slime: a wet glossy streak, a few overlapping blobs along a slow curve.
 */

export const NEST_ROOTS = 9;
export const NEST_R = 1.3;
export const WEB_RADIALS = 12;
export const WEB_RINGS = 6;
export const WEB_R = 1.5;
export const SPROUTS = 10;
/** Seconds for the sprouts to grow back after a nest burns out. */
export const SPROUT_SEC = 90;

/** Points (local, y up) along one root: from the rim ring up and curling in toward the heart. */
export function rootPath(i: number, n = NEST_ROOTS): [number, number, number][] {
  const a = (i / n) * Math.PI * 2 + (i % 2 ? 0.17 : -0.11);
  const h = 1.15 + ((i * 37) % 10) / 22; // 1.15 .. 1.6 m tall
  const out: [number, number, number][] = [];
  const steps = 6;
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    // radius: out at the base, bulging a little, then curling in past the centre line at the tip
    const r = NEST_R * (1 + 0.18 * Math.sin(Math.PI * t * 0.9)) * (1 - 0.82 * t * t);
    const twist = a + t * 0.55; // the roots twist as they rise
    const y = h * Math.sin((Math.PI / 2) * t) - 0.05;
    out.push([Math.cos(twist) * r, y, Math.sin(twist) * r]);
  }
  return out;
}

/** Thorn spots along a root: [index on path, side angle]. Two or three per root. */
export function thorns(i: number): [number, number][] {
  const n = 2 + (i % 2);
  return Array.from({ length: n }, (_, k) => [1 + k * 2, (i * 1.7 + k * 2.4) % (Math.PI * 2)] as [number, number]);
}

export interface BurnLook {
  /** 0..1 how much of each root glows ember-orange, from the base up */
  glow: number;
  /** 0..1 charred (dark grey) */
  char: number;
  burnt: boolean;
}

/** Look of a nest from its burn seconds (0 .. burnSec; burnSec = burnt out). */
export function burnLook(b: number, burnSec: number): BurnLook {
  if (b >= burnSec) return { glow: 0, char: 1, burnt: true };
  const q = Math.max(0, b / burnSec);
  return { glow: q, char: q * 0.6, burnt: false };
}

/** Heart pulse 0.6..1 (a slow breathing, ~0.4 Hz). */
export const heartPulse = (t: number, phase = 0): number => 0.8 + 0.2 * Math.sin(t * 2.5 + phase);

/** Sprout height 0..1 after a nest has been burnt `sec` seconds (staggered per sprout). */
export function sproutGrow(sec: number, i: number): number {
  const start = (i / SPROUTS) * 0.35 * SPROUT_SEC;
  const t = (sec - start) / (SPROUT_SEC * 0.6);
  return t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
}

/** Web strands as flat segments [x0, z0, x1, z1] (local), plus the height of the dome at a radius. */
export function webSegments(): [number, number, number, number][] {
  const out: [number, number, number, number][] = [];
  const ang = (k: number) => (k / WEB_RADIALS) * Math.PI * 2 + (k % 3) * 0.05;
  for (let k = 0; k < WEB_RADIALS; k++) out.push([0, 0, Math.cos(ang(k)) * WEB_R, Math.sin(ang(k)) * WEB_R]);
  for (let r = 1; r <= WEB_RINGS; r++) {
    const rr = (r / WEB_RINGS) * WEB_R * 0.96;
    for (let k = 0; k < WEB_RADIALS; k++) {
      const k2 = (k + 1) % WEB_RADIALS;
      // a spiral: each ring segment sags a little toward the centre between spokes
      out.push([Math.cos(ang(k)) * rr, Math.sin(ang(k)) * rr, Math.cos(ang(k2)) * rr, Math.sin(ang(k2)) * rr]);
    }
  }
  return out;
}

/** Sheet web dome height (m) at radius r: 0.22 m in the middle, down to the grass at the rim. */
export const webDome = (r: number): number => 0.04 + 0.22 * Math.max(0, 1 - (r / WEB_R) ** 2);

/** Dew: how much the silk catches the light — strongest at dawn (tod 0.22..0.32), a little at dusk. */
export function dewShine(tod: number): number {
  const d = Math.abs(tod - 0.27);
  const dusk = Math.abs(tod - 0.76);
  return Math.max(0, 1 - d / 0.08) * 0.8 + Math.max(0, 1 - dusk / 0.06) * 0.3;
}

/** Slime streak: blobs [x, z, rx, rz] (local) along a gentle curve, longest along +z. */
export function slimeBlobs(): [number, number, number, number][] {
  const out: [number, number, number, number][] = [];
  for (let i = 0; i < 6; i++) {
    const t = i / 5 - 0.5;
    out.push([Math.sin(t * 2.2) * 0.35, t * 2.4, 0.42 - Math.abs(t) * 0.3, 0.55]);
  }
  return out;
}
