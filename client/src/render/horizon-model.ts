/**
 * GFX-HORIZON — pure rules (no three.js) for the distant country round a v2 Moontrail world. The playable land ends
 * near ±980 m; beyond it the eye expects more land: low hills behind the last fields, higher hills behind those, and
 * toward the Ridge a range of mountains with snow on the tops. Each ring is drawn as a band following the camera (like
 * a sky layer, so it never comes closer), its ridge line from a few octaves of angular noise, raised on the side the
 * Ridge lies, and fades into the air with distance (aerial perspective: the further ring, the more of the fog colour,
 * more again at its foot where the valleys hold haze).
 */

export interface Ring {
  /** Distance from the camera (m), inside the 1600 m camera far plane. */
  radius: number;
  /** Ridge height above the base (m): base + amp · noise. */
  base: number;
  amp: number;
  /** Extra height toward the Ridge side (× of the height at its centre direction). */
  ridgeLift: number;
  /** Angular noise: lowest frequency (cycles per turn). Higher = more, narrower peaks. */
  freq: number;
  /** Share of the fog colour mixed in (0 = its own colour, 1 = only fog). */
  haze: number;
  /** Snow above this height (m), or Infinity for none. */
  snowAbove: number;
  /** Linear vertex colour of its slopes. */
  color: readonly [number, number, number];
}

export const RINGS: readonly Ring[] = [
  { radius: 1150, base: 14, amp: 55, ridgeLift: 0.3, freq: 7, haze: 0.22, snowAbove: Infinity, color: [0.045, 0.07, 0.045] },
  { radius: 1310, base: 30, amp: 90, ridgeLift: 0.55, freq: 5, haze: 0.36, snowAbove: Infinity, color: [0.06, 0.08, 0.09] },
  { radius: 1480, base: 50, amp: 130, ridgeLift: 0.85, freq: 4, haze: 0.5, snowAbove: 220, color: [0.09, 0.11, 0.14] },
];

/** Linear «air blue» the haze leans toward (real distant hills turn blue, not the colour of the ground haze). */
export const AIR_BLUE: readonly [number, number, number] = [0.36, 0.5, 0.72];
/** How much of the air blue goes into the haze colour (the rest is the scene's fog colour). */
export const AIR_SHARE = 0.55;

export const HORIZON = {
  /** Columns round each ring. */
  segments: 240,
  /** The band reaches this far below y = 0 so no gap shows on a hill top. */
  foot: -80,
  /** The Ridge centre of the v2 Moontrail map (data/world-map.json region `ridge`): the mountains rise that way. */
  ridge: { x: -650, z: -490 },
  /** How wide the Ridge side's lift spreads (cos power: higher = narrower). */
  ridgePow: 2,
} as const;

export const horizonOn = (search: string): boolean => new URLSearchParams(search).get('horizon') !== '0';

/** Fast deterministic hash → [0, 1). */
function hash01(a: number, b: number): number {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

/** Periodic smooth value noise round the circle: `f` knots per turn, t in [0, 1). */
function loopNoise(seed: number, f: number, t: number): number {
  const x = t * f;
  const i = Math.floor(x), u = x - i;
  const s = u * u * (3 - 2 * u);
  const a = hash01(seed, ((i % f) + f) % f), b = hash01(seed, (((i + 1) % f) + f) % f);
  return a + (b - a) * s;
}

/**
 * Ridge height (m) of `ring` (index into RINGS) at compass angle `ang` (radians, atan2(dx, dz) like the rest of the
 * game: 0 = +z). Three octaves, the peaks sharpened (ridged noise), lifted toward the Ridge side.
 */
export function ridgeHeight(seed: number, ring: number, ang: number, ridgeAng: number): number {
  const r = RINGS[ring]!;
  const t = (((ang / (Math.PI * 2)) % 1) + 1) % 1;
  let n = 0, w = 0;
  for (let o = 0; o < 3; o++) {
    const f = r.freq * 2 ** o, a = 0.5 ** o;
    const v = loopNoise(seed * 7 + ring * 131 + o * 17, f, t);
    // ridged: sharp crests, rounded saddles
    n += a * (1 - Math.abs(v * 2 - 1)) ** 1.4;
    w += a;
  }
  n /= w;
  const toward = Math.max(0, Math.cos(ang - ridgeAng)) ** HORIZON.ridgePow;
  return (r.base + r.amp * n) * (1 + r.ridgeLift * toward);
}

/** Compass angle from the camp to the Ridge centre. */
export function ridgeAngle(camp: { x: number; z: number }): number {
  return Math.atan2(HORIZON.ridge.x - camp.x, HORIZON.ridge.z - camp.z);
}

/** The vertical angle (degrees) a ridge point makes seen from eye height `eyeY` over the band's base y = 0. */
export function elevationDeg(height: number, radius: number, eyeY: number): number {
  return (Math.atan2(height - eyeY, radius) * 180) / Math.PI;
}

/**
 * Aerial perspective: how much of the fog colour is in a ring's colour at height fraction `v` (0 foot .. 1 crest) under
 * `weather`. Haze grows at the foot (valley haze), and fog / rain swallow the far rings.
 */
export function hazeAt(ring: number, v: number, weather: string): number {
  const base = RINGS[ring]!.haze + 0.22 * (1 - Math.min(1, Math.max(0, v)));
  const wx = weather === 'fog' ? 1 : weather === 'storm' ? 0.75 : weather === 'rain' ? 0.55 : 0;
  return Math.min(1, base + (1 - base) * wx * (0.75 + 0.25 * ring / (RINGS.length - 1)));
}

/**
 * H2: how a band's face is lit by the sun. `sunX, sunY, sunZ` is the unit direction TO the sun; (ox, oz) the band's
 * outward direction at this column (from the camera). The face the camera sees looks back toward the camera, so it is
 * lit when the sun is on the camera's side (front light) and in shadow when the sun stands behind the hills (backlit).
 * Returns the brightness factor and how warm (0..1) the light is: low sun, front light, more on snow (alpenglow).
 */
export function sunOnBand(sunX: number, sunY: number, sunZ: number, ox: number, oz: number, snow: boolean): { k: number; warm: number } {
  const day = Math.max(0, Math.min(1, sunY * 6 + 0.45));
  const h = Math.hypot(sunX, sunZ) || 1;
  const facing = -(sunX / h) * ox - (sunZ / h) * oz; // 1 = sun behind the camera, -1 = sun behind the hills
  const low = Math.max(0, 1 - Math.max(0, sunY) * 3.2) * day;
  const k = 1 + 0.25 * Math.max(0, facing) * day - 0.3 * Math.max(0, -facing) * low;
  const warm = Math.min(1, low * Math.max(0, facing) * (snow ? 1 : 0.6));
  return { k, warm };
}
