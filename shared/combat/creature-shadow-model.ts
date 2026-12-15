/**
 * CREATURE-SHADOWS — pure rules for the soft ground shadow under every creature and boss (no three.js; root tests read
 * it). Before, mobs and bosses cast no shadow at all, so on sand and snow they looked pasted onto the ground.
 *
 * One decal per creature:
 * - contact: a soft dark oval the size of the body's footprint, always (also at night and under clouds);
 * - sun: in a clear day the oval stretches and slides away from the sun, by the body height over the sun's slope
 *   (low sun = long shadow), capped so a dawn shadow never runs off across the map;
 * - air: a flying or leaping body's shadow grows softer, fainter and a little wider with height, and is gone above
 *   ~8 m (a raven overhead leaves a faint moving smudge, a wisp high up none).
 */

export const CSHADOW = {
  /** max decals in the one draw, and how far from the camera they show (they fade out over the last fadeM) */
  max: 64,
  rangeM: 60,
  fadeM: 15,
  /** contact darkness on the ground at rest (× the soft texture: ~0.5 at the oval's middle on screen) */
  contact: 0.78,
  /** in the air: e-folding height (m) of the fade, and the height above which nothing is drawn */
  airFadeM: 2.6,
  airMaxM: 8,
  /** the sun stretch is capped at this many body heights */
  maxStretchH: 1.6,
} as const;

export interface ShadowIn {
  /** footprint: length along the body (m) and width across it */
  length: number;
  width: number;
  /** body height (m) */
  height: number;
  /** body yaw (rad): +z forward at 0 */
  yaw: number;
  /** height of the body's feet above the ground (m); 0 when standing */
  air: number;
}

export interface SunIn {
  /** unit vector toward the sun (sky.ts convention); y ≤ 0 = below the horizon */
  x: number;
  y: number;
  z: number;
  weather: string | undefined;
}

export interface ShadowOut {
  /** centre offset from the body (m) */
  dx: number;
  dz: number;
  /** half sizes (m) of the oval and its yaw */
  along: number;
  across: number;
  yaw: number;
  alpha: number;
}

const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const smooth = (e0: number, e1: number, v: number): number => {
  const t = clamp((v - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

/** How much of the sun shadow shows: none at night / dusk or under clouds, full in a clear high day. */
export function sunK(sun: SunIn): number {
  const cloud = sun.weather === 'storm' ? 0 : sun.weather === 'rain' || sun.weather === 'fog' ? 0.25 : 1;
  return smooth(0.04, 0.25, sun.y) * cloud;
}

/** The decal for one body. */
export function creatureShadow(b: ShadowIn, sun: SunIn): ShadowOut | null {
  if (!(b.air < CSHADOW.airMaxM)) return null;
  const air = Math.max(0, b.air);
  const fade = Math.exp(-air / CSHADOW.airFadeM);
  const grow = 1 + 0.12 * air;
  const l = Math.max(0.25, b.length * 0.55) * grow;
  const w = Math.max(0.2, b.width * 0.6) * grow;
  const k = sunK(sun);
  const horiz = Math.hypot(sun.x, sun.z);
  let dx = 0, dz = 0, stretch = 0, yaw = b.yaw, along = l, across = w;
  if (k > 0 && horiz > 1e-3 && sun.y > 0) {
    // the shadow of a body of height h falls h / tan(elevation) away from the sun; we draw its middle
    const run = Math.min(CSHADOW.maxStretchH * b.height, (b.height * horiz) / Math.max(0.05, sun.y));
    stretch = run * k;
    const ux = -sun.x / horiz, uz = -sun.z / horiz;
    dx = ux * (stretch * 0.5 + air * horiz / Math.max(0.05, sun.y) * 0.5 * k);
    dz = uz * (stretch * 0.5 + air * horiz / Math.max(0.05, sun.y) * 0.5 * k);
    // blend the oval toward the sun axis as it stretches
    const sunYaw = Math.atan2(ux, uz);
    const mix = clamp(stretch / Math.max(0.3, l * 2), 0, 1);
    const ay = Math.atan2(Math.sin(b.yaw) * (1 - mix) + Math.sin(sunYaw) * mix, Math.cos(b.yaw) * (1 - mix) + Math.cos(sunYaw) * mix);
    yaw = ay;
    along = Math.max(l, w) * (1 - mix) + (Math.max(l, w) + stretch * 0.5) * mix;
    across = Math.min(l, w) * (1 - mix) + Math.max(w, l * 0.7) * 0.8 * mix;
  }
  // contact darkness: a bit lighter where the sun stretches it (spread over more ground), darker in shade
  const alpha = CSHADOW.contact * fade * (1 - 0.25 * clamp(stretch / Math.max(0.5, b.height), 0, 1));
  return { dx, dz, along, across, yaw, alpha };
}

/** Distance fade from the camera (1 near, 0 at rangeM). */
export const rangeFade = (d: number): number => clamp((CSHADOW.rangeM - d) / CSHADOW.fadeM, 0, 1);

/**
 * Footprint of a creature model from its sockets (local, +z forward): length mouth → tail, width ~ half of it for
 * a four-legged body, height from the eyes. Upright bodies (mouth over tail) get a small round footprint.
 */
export function footprintOf(s: { mouth?: [number, number, number]; tail?: [number, number, number]; eyes?: [number, number, number] }, fallbackH = 1): { length: number; width: number; height: number } {
  const h = Math.max(0.2, s.eyes?.[1] ?? s.mouth?.[1] ?? fallbackH);
  if (s.mouth && s.tail) {
    const len = Math.abs(s.mouth[2] - s.tail[2]);
    if (len > 0.3) return { length: len * 1.05, width: Math.max(0.3, Math.min(len * 0.5, h * 0.7)), height: h };
  }
  const r = Math.max(0.45, h * 0.32);
  return { length: r * 2, width: r * 1.7, height: h };
}

/** `?cshadow=0` switches the creature shadows off (A/B, safety). */
export const creatureShadowsOff = (search: string): boolean => /[?&]cshadow=0(&|$)/.test(search);
