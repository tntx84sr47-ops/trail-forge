/**
 * GFX-EAVEDRIPS (LIVEOPS) — «rain drips from the eaves»: the rules, pure (no three.js; eavedrips.ts and the tests use
 * them). Rain running down a roof leaves it at the lowest edge, the eaves: in a downpour as a fringe of quick drops, after
 * the rain as single slow drips for a minute or so. Each drop falls freely (g) from the eave to the ground and bursts
 * into a small splash. Eaves are found from the building's own geometry: rays cast down along the outline of its
 * footprint; the eave is where those hits lie lowest (the gable ends rise toward the ridge and are left out).
 */

export const ED = {
  /** spacing of the downward rays along the footprint outline (m), inset from its edge (m) */
  spacing: 0.22,
  inset: 0.06,
  /** inward step (m) from the footprint outline until a downward ray meets the roof */
  stepIn: 0.08,
  /** a building needs to be this tall and wide (m) to have a roof worth dripping from */
  minH: 2.0,
  minW: 1.6,
  /** hits within this height of the lowest roof hit count as eaves (m); and at least this high over the base (m) */
  eaveBand: 0.35,
  minEave: 1.3,
  /** drop period (s) in a downpour and as a last slow drip */
  periodFast: 0.25,
  periodSlow: 5,
  /** streak: width, base length, motion-blur seconds; splash: duration (s), radius (m) */
  width: 0.02,
  len: 0.05,
  blurS: 0.05,
  splashS: 0.16,
  splashR: 0.13,
  /** reach (m) and caps */
  nearM: 55,
  maxDrips: 3000,
  perBuilding: 220,
  g: 9.81,
} as const;

export function eavedripsOff(search: string): boolean {
  return /[?&]eavedrips=0\b/.test(search);
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** 0..1 how hard the eaves drip: the rain itself, and for a while after it the roof still drains (fx.wet stays high). */
export function dripRate(rain: number, wet: number): number {
  return Math.max(clamp01(rain), 0.3 * smooth(0.55, 0.95, wet));
}

/** Seconds between two drops of one drip point at this rate (0 → none). */
export function dripPeriod(rate: number): number {
  if (rate < 0.02) return Infinity;
  return ED.periodFast + (ED.periodSlow - ED.periodFast) * Math.pow(1 - clamp01(rate), 3);
}

/** Time a drop takes to fall height h (m). */
export function fallTime(h: number): number {
  return Math.sqrt((2 * Math.max(0, h)) / ED.g);
}

/**
 * Where a drop of this drip point is at time t: falling (`y` below the eave, `v` its speed), splashing (`k` 0..1 of
 * the burst) or between drops.
 */
export function dropAt(t: number, period: number, seed: number, h: number): { phase: 'fall' | 'splash' | 'none'; y: number; v: number; k: number } {
  if (!Number.isFinite(period)) return { phase: 'none', y: 0, v: 0, k: 0 };
  const tt = ((((t / period + seed) % 1) + 1) % 1) * period;
  const tf = fallTime(h);
  if (tt < tf) return { phase: 'fall', y: 0.5 * ED.g * tt * tt, v: ED.g * tt, k: 0 };
  if (tt < tf + ED.splashS) return { phase: 'splash', y: h, v: 0, k: (tt - tf) / ED.splashS };
  return { phase: 'none', y: 0, v: 0, k: 0 };
}

/** Points round a footprint rectangle (local x/z bounds), inset, every `spacing` m. */
export function outline(minX: number, maxX: number, minZ: number, maxZ: number): [number, number][] {
  const out: [number, number][] = [];
  const a = minX + ED.inset, b = maxX - ED.inset, c = minZ + ED.inset, d = maxZ - ED.inset;
  if (b <= a || d <= c) return out;
  const side = (x0: number, z0: number, x1: number, z1: number) => {
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / ED.spacing));
    for (let i = 0; i < n; i++) out.push([x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n]);
  };
  side(a, c, b, c);
  side(b, c, b, d);
  side(b, d, a, d);
  side(a, d, a, c);
  return out;
}

/** From the downward hits along the outline (local heights over the building's base), keep the eaves. */
export function pickEaves<T extends { y: number }>(hits: readonly T[]): T[] {
  const roof = hits.filter((h) => h.y >= ED.minEave);
  if (!roof.length) return [];
  const low = Math.min(...roof.map((h) => h.y));
  return roof.filter((h) => h.y <= low + ED.eaveBand);
}
