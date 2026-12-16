/**
 * GFX-METEORS (LIVEOPS) — «shooting stars», pure rules (no `three`; root tests import this).
 * On clear nights a meteor now and then streaks over the sky: a short straight path (a great-circle arc) running away from
 * the night's radiant, so the streaks of one night share a direction, as in a real shower. The dry season is the shower
 * season (more of them). Rarely one is a fireball: slower, longer, brighter, green-white, with a glowing trail that lingers.
 */

export type Weather = 'clear' | 'rain' | 'storm' | 'fog';
export type Season = 'wet' | 'dry';
export type V3 = [number, number, number];

export const METEOR = {
  dist: 600, // drawn on a shell this far from the camera (the sky dome is 900 m)
  slots: 3, // at most this many at once
  ratePerMin: { wet: 2.2, dry: 5.5 } as Record<Season, number>, // game rate (a real sporadic rate is ~0.1/min: too rare to ever see)
  fireballChance: 0.05,
  minStartEl: 0.21, // rad (12°): no streaks starting at the horizon behind the hills
  durMin: 0.35,
  durMax: 1.1,
  lenMin: 0.14, // rad (8°)
  lenMax: 0.42, // rad (24°)
  fireDurMin: 1.8,
  fireDurMax: 3.2,
  fireLenMin: 0.3,
  fireLenMax: 0.6,
  trailS: 2.5, // the fireball trail glows on this long after the head is gone
} as const;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Small deterministic RNG (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** How dark it is (0 day … 1 full night) for the game clock (sky.ts: sunrise 0.25, sunset 0.75). */
export function nightK(tod: number): number {
  const s = Math.sin((tod - 0.25) * Math.PI * 2);
  return smooth(0.05, 0.2, -s);
}

/** Meteors per minute right now: night, clear sky; the dry season is the shower season. */
export function meteorRate(tod: number, season: Season, weather: Weather): number {
  if (weather !== 'clear') return 0;
  const n = nightK(tod);
  if (n < 0.5) return 0;
  return METEOR.ratePerMin[season] * n;
}

/** Seconds to the next meteor (Poisson: exponential gaps) for a uniform `u` in (0,1]; Infinity when none fall. */
export function meteorGap(u: number, ratePerMin: number): number {
  if (!(ratePerMin > 0)) return Infinity;
  return (-Math.log(clamp(u, 1e-6, 1)) * 60) / ratePerMin;
}

/** Unit vector from azimuth (x = cos, z = sin) and elevation. */
export function dirOf(az: number, el: number): V3 {
  const c = Math.cos(el);
  return [Math.cos(az) * c, Math.sin(el), Math.sin(az) * c];
}

const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** The point at angular distance d from the radiant R, at position angle phi round it. */
export function aroundRadiant(R: V3, d: number, phi: number): V3 {
  const up: V3 = Math.abs(R[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0];
  const u = norm(cross(R, up));
  const v = cross(R, u);
  const s = Math.sin(d),
    c = Math.cos(d),
    cp = Math.cos(phi),
    sp = Math.sin(phi);
  return norm([R[0] * c + (u[0] * cp + v[0] * sp) * s, R[1] * c + (u[1] * cp + v[1] * sp) * s, R[2] * c + (u[2] * cp + v[2] * sp) * s]);
}

/** Tonight's radiant: somewhere 35–70° up. */
export function radiantFor(seed: number): V3 {
  const r = rng(seed ^ 0xa11e);
  return dirOf(r() * Math.PI * 2, 0.61 + r() * 0.61);
}

export type MeteorPlan = { a: V3; b: V3; dur: number; fire: boolean; bright: number };

/** Meteor number `n` of tonight: a start 15–60° from the radiant, flying straight away from it; starts ≥12° up. */
export function meteorPlan(seed: number, n: number, R: V3): MeteorPlan {
  const r = rng(Math.imul(n + 1, 0x9e3779b1) ^ seed);
  const fire = r() < METEOR.fireballChance;
  for (let k = 0; k < 12; k++) {
    const d0 = 0.26 + r() * 0.79;
    const phi = r() * Math.PI * 2;
    const len = fire ? METEOR.fireLenMin + r() * (METEOR.fireLenMax - METEOR.fireLenMin) : METEOR.lenMin + r() * (METEOR.lenMax - METEOR.lenMin);
    const a = aroundRadiant(R, d0, phi);
    if (Math.asin(a[1]) < METEOR.minStartEl) continue;
    const b = aroundRadiant(R, d0 + len, phi);
    const dur = fire ? METEOR.fireDurMin + r() * (METEOR.fireDurMax - METEOR.fireDurMin) : METEOR.durMin + r() * (METEOR.durMax - METEOR.durMin);
    return { a, b, dur, fire, bright: fire ? 1 : 0.45 + r() * 0.55 };
  }
  // the radiant is low and every try fell under the hills: a short one straight down from overhead instead
  return { a: dirOf(r() * 6.283, 1.1), b: dirOf(r() * 6.283, 0.8), dur: 0.6, fire: false, bright: 0.6 };
}

/** Brightness over life u (0..1): a quick rise, a flare near the end, a snap out. */
export function meteorLight(u: number, fire: boolean): number {
  if (u <= 0 || u >= 1) return 0;
  const rise = smooth(0, 0.15, u);
  const flare = fire ? 1 + 0.8 * Math.exp(-(((u - 0.78) / 0.08) ** 2)) : 1 + 0.35 * Math.exp(-(((u - 0.7) / 0.1) ** 2));
  return rise * flare * (1 - smooth(0.88, 1, u));
}

/** `?meteors=0` switches the layer off. */
export function meteorsOff(search: string): boolean {
  return /[?&]meteors=0(&|$)/.test(search);
}
