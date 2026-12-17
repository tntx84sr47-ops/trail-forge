/**
 * GFX-NIGHTSKY (LIVEOPS) — «a real starry night», pure rules (no `three`; root tests import this).
 *
 * N1 crisp stars: a fixed catalogue of a few thousand stars on the celestial sphere with a real brightness spread
 *    (each magnitude fainter has ~2.8× as many stars, so few bright, many faint) and real colours (hot blue-white to
 *    cool orange, from the B−V colour index); faint stars crowd toward the Milky Way; they twinkle, most near the horizon.
 * N2 the Milky Way: a soft band along the galactic plane, brightest toward the galactic centre, cut by dark dust lanes.
 * N3 the sky turns: the celestial sphere spins round the pole (north, raised by the latitude) once a game day, so stars
 *    rise in the east, as the sun does. Stars come out in order of brightness as the twilight goes; the moon, fog and
 *    cloud wash out the faint ones and the Milky Way; nothing in rain or storm.
 */

import { REAL_STARS } from './data/real-stars';

export type Weather = 'clear' | 'rain' | 'storm' | 'fog';
export type V3 = [number, number, number];

export const NIGHT = {
  /** stars on High / on Low */
  stars: 4200,
  starsLow: 1400,
  /** catalogue magnitudes: the brightest and the faintest */
  magMin: -1.2,
  magMax: 6.2,
  /** star counts grow by 10^slope per magnitude */
  slope: 0.45,
  /** latitude (rad) of the game's world (a warm southern land, ~27° N) */
  lat: (27 * Math.PI) / 180,
  /** the share of faint stars crowded toward the galactic plane, and the crowd's width (rad) */
  planeShare: 0.4,
  planeWidth: 0.2,
  /** the limiting magnitude in a dark clear sky / the loss with the moon up / in fog */
  limit: 6.2,
  moonLoss: 0.6,
  fogLoss: 3.2,
  /** the sidereal phase: puts the galactic centre high in the south late in the evening mid wet season (day 3) */
  phase: 4.28,
  /** GFX-REALSKY: the game year (days: a wet and a dry season of shared/seasons.ts SEASON_DAYS each); the stars rise a
   *  little earlier each night, so the wet (summer) nights show the Milky Way's core, the dry (winter) nights Orion */
  yearDays: 12,
  midWet: 3,
} as const;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const D = Math.PI / 180;

export function nightskyOff(search: string): boolean {
  return /[?&]nightsky=0(&|$)/.test(search);
}

/** GFX-REALSKY: `?realsky=0` falls back to the seeded catalogue. */
export function realskyOff(search: string): boolean {
  return /[?&]realsky=0(&|$)/.test(search);
}

/** Mulberry32: the catalogue is the same on every device and every visit. */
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

/** A magnitude for u in 0..1, from the counts law N(<m) ∝ 10^(slope·m). */
export function magFor(u: number): number {
  const s = NIGHT.slope;
  const lo = Math.pow(10, s * NIGHT.magMin), hi = Math.pow(10, s * NIGHT.magMax);
  return Math.log10(lo + u * (hi - lo)) / s;
}

/** A star's colour from its B−V colour index (−0.3 hot blue-white … 1.8 cool orange-red), linear 0..1 RGB. */
export function bvColor(bv: number): V3 {
  const K: [number, V3][] = [
    [-0.3, [0.62, 0.72, 1]],
    [0, [0.8, 0.86, 1]],
    [0.4, [0.97, 0.97, 1]],
    [0.65, [1, 0.95, 0.85]],
    [1.0, [1, 0.85, 0.66]],
    [1.5, [1, 0.74, 0.5]],
    [1.8, [1, 0.66, 0.42]],
  ];
  const v = clamp(bv, -0.3, 1.8);
  for (let i = 0; i + 1 < K.length; i++) {
    const [a, ca] = K[i]!, [b, cb] = K[i + 1]!;
    if (v <= b) {
      const t = (v - a) / (b - a);
      return [ca[0] + (cb[0] - ca[0]) * t, ca[1] + (cb[1] - ca[1]) * t, ca[2] + (cb[2] - ca[2]) * t];
    }
  }
  return K[K.length - 1]![1];
}

/** The galactic north pole and centre in the celestial frame (z = the celestial pole): RA/Dec of the real ones. */
function radec(ra: number, dec: number): V3 {
  return [Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec)];
}
export const GAL_POLE: V3 = radec(192.86 * D, 27.13 * D);
export const GAL_CENTRE: V3 = radec(266.4 * D, -28.94 * D);

const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

export type Star = { d: V3; mag: number; col: V3; seed: number };

/** The star catalogue (celestial frame). */
export function catalogue(n: number, seed = 20261217, magLo: number = NIGHT.magMin): Star[] {
  const r = rng(seed);
  const out: Star[] = [];
  const gx = norm(GAL_CENTRE), gz = GAL_POLE, gy = cross(gz, gx);
  const s = NIGHT.slope, lo = Math.pow(10, s * magLo), hi = Math.pow(10, s * NIGHT.magMax);
  for (let i = 0; i < n; i++) {
    const mag = Math.log10(lo + r() * (hi - lo)) / s;
    let d: V3;
    if (mag > 4 && r() < NIGHT.planeShare) {
      // crowd toward the Milky Way: galactic longitude anywhere, latitude a narrow gaussian
      const l = r() * Math.PI * 2;
      const g = (r() + r() + r() - 1.5) * NIGHT.planeWidth * 1.6;
      const cb = Math.cos(g), sb = Math.sin(g);
      d = norm([
        gx[0] * cb * Math.cos(l) + gy[0] * cb * Math.sin(l) + gz[0] * sb,
        gx[1] * cb * Math.cos(l) + gy[1] * cb * Math.sin(l) + gz[1] * sb,
        gx[2] * cb * Math.cos(l) + gy[2] * cb * Math.sin(l) + gz[2] * sb,
      ]);
    } else {
      const z = r() * 2 - 1, a = r() * Math.PI * 2, s = Math.sqrt(1 - z * z);
      d = [s * Math.cos(a), s * Math.sin(a), z];
    }
    // B−V: most stars sun-like to orange, a few hot blue ones (more among the bright)
    const u = r();
    const bv = u < (mag < 2 ? 0.3 : 0.12) ? -0.25 + r() * 0.3 : 0.25 + r() * r() * 1.5 + r() * 0.2;
    out.push({ d, mag, col: bvColor(bv), seed: r() });
  }
  return out;
}

/** GFX-REALSKY R1: the real stars (RA/Dec, magnitude, B−V from Hipparcos via d3-celestial), brightest first. */
export function realCatalogue(): Star[] {
  const out: Star[] = [];
  for (let i = 0; i + 3 < REAL_STARS.length; i += 4) {
    const ra = (REAL_STARS[i]! / 100) * D, dec = (REAL_STARS[i + 1]! / 100) * D;
    out.push({ d: radec(ra, dec), mag: REAL_STARS[i + 2]! / 100, col: bvColor(REAL_STARS[i + 3]! / 100), seed: hashSeed(i) });
  }
  return out;
}

const hashSeed = (i: number) => {
  const v = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return v - Math.floor(v);
};

/** The sky drawn: the real stars, filled out below their limit with faint seeded ones (most along the Milky Way). */
export function skyCatalogue(n: number = NIGHT.stars, real = true): Star[] {
  if (!real) return catalogue(n);
  const r = realCatalogue();
  const faintest = r.reduce((m, s) => Math.max(m, s.mag), -9);
  return r.concat(catalogue(Math.max(0, n - r.length), 20261217, faintest));
}

/** The sky's star at RA/Dec (deg) in the celestial frame. */
export function celestial(raDeg: number, decDeg: number): V3 {
  return radec(raDeg * D, decDeg * D);
}

/**
 * The sky's turn: a row-major 3×3 matrix taking celestial directions to the world (y up, +x east as the game's sun
 * rises, north = −z). The pole stands `lat` above the northern horizon; at tod 0.25 the RA-0 point is rising in the east.
 */
export function skyMatrix(tod: number, lat: number = NIGHT.lat, days: number = NIGHT.midWet): number[] {
  const s = Math.sin(lat), c = Math.cos(lat);
  const Z: V3 = [0, s, -c]; // the pole
  const X0: V3 = [1, 0, 0]; // east
  const Y0 = cross(Z, X0); // below the pole, toward the lower culmination
  const th = -Math.PI * 2 * (tod - 0.25) + NIGHT.phase - (Math.PI * 2 * (days - NIGHT.midWet)) / NIGHT.yearDays;
  const ct = Math.cos(th), st = Math.sin(th);
  const X: V3 = [ct * X0[0] + st * Y0[0], ct * X0[1] + st * Y0[1], ct * X0[2] + st * Y0[2]];
  const Y: V3 = [-st * X0[0] + ct * Y0[0], -st * X0[1] + ct * Y0[1], -st * X0[2] + ct * Y0[2]];
  // columns X, Y, Z → row-major
  return [X[0], Y[0], Z[0], X[1], Y[1], Z[1], X[2], Y[2], Z[2]];
}

export function apply(m: number[], v: V3): V3 {
  return [m[0]! * v[0] + m[1]! * v[1] + m[2]! * v[2], m[3]! * v[0] + m[4]! * v[1] + m[5]! * v[2], m[6]! * v[0] + m[7]! * v[1] + m[8]! * v[2]];
}

/** Sun height (sin) for the game clock. */
export function sunSin(tod: number): number {
  return Math.sin((tod - 0.25) * Math.PI * 2);
}

/** How dark the sky is: 0 in daylight and civil twilight, 1 in full night. */
export function darkK(tod: number): number {
  return smooth(-0.02, -0.3, sunSin(tod));
}

/** The weather's say: clear 1, fog thin, rain or storm none. */
export function weatherK(w: Weather): number {
  return w === 'clear' ? 1 : w === 'fog' ? 0.35 : 0;
}

/**
 * The faintest star you can see right now (magnitude). Bright ones come out first at dusk: −6 (nothing) in daylight to
 * NIGHT.limit in a dark sky; a full moon costs NIGHT.moonLoss (less as it wanes: `moonLight` = its lit fraction),
 * fog NIGHT.fogLoss.
 */
export function limitMag(tod: number, weather: Weather, moonUp: boolean, moonLight = 1): number {
  if (weatherK(weather) === 0) return -9;
  const k = darkK(tod);
  let m = -6 + (NIGHT.limit + 6) * Math.pow(k, 0.7); // −6 by day: not even Venus; it comes out first at dusk
  if (moonUp) m -= NIGHT.moonLoss * k * moonLight;
  if (weather === 'fog') m -= NIGHT.fogLoss;
  return m;
}

/** The Milky Way's strength: dark sky, clear, fainter with the moon up (by its lit fraction, GFX-MOON). */
export function milkyK(tod: number, weather: Weather, moonUp: boolean, moonLight = 1): number {
  const k = smooth(0.55, 1, darkK(tod)) * weatherK(weather);
  return k * (moonUp ? 1 - 0.3 * moonLight : 1);
}

/** A star's brightness (0..1) at limiting magnitude `lim`: fades in over the last 1.2 magnitudes. */
export function starVis(mag: number, lim: number): number {
  return clamp((lim - mag) / 1.2, 0, 1);
}

/** Twinkle depth by height above the horizon (sin of the elevation): steady overhead, strong low down. */
export function twinkleAmp(sinEl: number): number {
  return 0.06 + 0.5 * (1 - smooth(0.05, 0.6, sinEl));
}

/** The Milky Way's brightness (0..1) toward a celestial direction: a band, a bulge at the centre, dark lanes not included. */
export function milkyAt(c: V3): number {
  const b = Math.asin(clamp(dot(c, GAL_POLE), -1, 1));
  const gx = norm(GAL_CENTRE), gy = cross(GAL_POLE, gx);
  const l = Math.atan2(dot(c, gy), dot(c, gx));
  const w = 0.11 + 0.1 * Math.exp(-(l * l) / 0.5);
  return Math.exp(-(b * b) / (w * w)) * (0.35 + 0.65 * Math.exp(-(l * l) / 0.9));
}

/**
 * GFX-REALSKY R2 the planets. Venus keeps close to the sun: east of it (the evening star, setting after it) for half of
 * its cycle, west of it (the morning star) for the other half, lost in the glare near conjunction. Jupiter, Saturn and Mars
 * wander slowly along the ecliptic among the stars. Periods are in game days (shortened so a family sees them move).
 */
export const PLANETS = {
  daySec: 120,
  venus: { mag: -4.2, maxElong: 46, period: 48, bv: 0.8 },
  outer: [
    { name: 'Jupiter', mag: -2.2, period: 140, lon0: 250, bv: 0.85 },
    { name: 'Saturn', mag: 0.6, period: 340, lon0: 330, bv: 1.0 },
    { name: 'Mars', mag: 0.4, period: 70, lon0: 120, bv: 1.5 },
  ],
  /** the ecliptic's tilt to the celestial equator (rad) */
  obliquity: (23.44 * Math.PI) / 180,
} as const;

/** Venus' elongation from the sun (deg, + east = evening star) at a game clock (s). */
export function venusElong(simTime: number): number {
  const t = simTime / PLANETS.daySec / PLANETS.venus.period;
  return PLANETS.venus.maxElong * Math.sin(t * Math.PI * 2 + 0.6);
}

/** Venus' brightness share: lost in the glare within ~10° of the sun. */
export function venusVis(elongDeg: number): number {
  return smooth(8, 14, Math.abs(elongDeg));
}

/** A point on the ecliptic at longitude λ (deg), in the celestial frame. */
export function ecliptic(lonDeg: number): V3 {
  const l = lonDeg * D, e = PLANETS.obliquity;
  return [Math.cos(l), Math.sin(l) * Math.cos(e), Math.sin(l) * Math.sin(e)];
}

/** An outer planet's place (celestial frame) at a game clock (s). */
export function outerPlanet(i: number, simTime: number): V3 {
  const p = PLANETS.outer[i]!;
  return ecliptic(p.lon0 + (360 * simTime) / PLANETS.daySec / p.period);
}

/** Venus in the world (unit): where the game's sun was (evening star) or will be (morning star) by its elongation. */
export function venusDir(tod: number, simTime: number): V3 {
  const a = (tod - venusElong(simTime) / 360 - 0.25) * Math.PI * 2;
  return norm([Math.cos(a) * 180, Math.sin(a) * 180, Math.sin(a * 0.35) * 40]);
}
