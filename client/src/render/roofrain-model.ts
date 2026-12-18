/**
 * GFX-ROOFRAIN (LIVEOPS) — «rain on the roofs»: the rules, pure (no three.js; roofrain.ts and the tests use them).
 * R1: rain hitting a roof bursts into a crown of tiny droplets that bounce a few cm up and fall back; in a storm
 * there are more of them and a faint spray haze hangs over the roofs. R2: under each eave the water from the roof
 * soaks a darker strip of ground (the drip line), darker than the rest of the wet ground and drying later.
 */

export const RR = {
  /** roof sample grid spacing (m); a sample counts as roof when it is this high over the base (m) */
  grid: 0.45,
  minRoof: 1.3,
  /** how far a burst may move inside its cell each time (m), so the roof does not sparkle at fixed spots */
  jitter: 0.4,
  /** seconds between bursts of one cell at full rain, and at light rain */
  periodFast: 0.22,
  periodSlow: 0.9,
  /** a burst: droplet count, life (s), up / out speed (m/s), droplet size (m) */
  drops: 4,
  life: 0.16,
  up: 0.9,
  out: 0.45,
  size: 0.022,
  /** storm spray haze: every n-th roof sample, sprite size (m), opacity */
  hazeEvery: 7,
  hazeSize: 2.2,
  hazeA: 0.16,
  /** drip line: strip width (m), darkening, gloss */
  lineW: 0.45,
  lineDark: 0.6,
  /** reach and caps */
  nearM: 45,
  maxBursts: 4000,
  perBuilding: 360,
  g: 9.81,
} as const;

export function roofrainOff(search: string): boolean {
  return /[?&]roofrain=0\b/.test(search);
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Seconds between bursts of one roof cell: none when dry, faster the harder it rains. */
export function burstPeriod(rain: number): number {
  if (rain < 0.05) return Infinity;
  return RR.periodSlow + (RR.periodFast - RR.periodSlow) * smooth(0.05, 1, rain);
}

/** Storm haze strength 0..1: only in hard rain. */
export function hazeK(rain: number): number {
  return smooth(0.4, 0.9, rain);
}

/** Drip line darkness 0..1: comes with the roof's water (rain) and outlasts the ground's own soak (fx.wet). */
export function dripLineK(rain: number, wet: number): number {
  return Math.max(smooth(0.05, 0.5, rain), smooth(0.25, 0.8, wet));
}

/** Points of a grid over a footprint (local x/z bounds), cell centres every `grid` m. */
export function roofGrid(minX: number, maxX: number, minZ: number, maxZ: number): [number, number][] {
  const out: [number, number][] = [];
  const nx = Math.floor((maxX - minX) / RR.grid), nz = Math.floor((maxZ - minZ) / RR.grid);
  if (nx < 1 || nz < 1) return out;
  const ox = minX + (maxX - minX - nx * RR.grid) / 2 + RR.grid / 2, oz = minZ + (maxZ - minZ - nz * RR.grid) / 2 + RR.grid / 2;
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) out.push([ox + i * RR.grid, oz + j * RR.grid]);
  return out;
}

/** A stable 0..1 hash (same as the shader's). */
export function hash1(n: number): number {
  const s = Math.sin(n * 12.9898) * 43758.5453;
  return s - Math.floor(s);
}

/**
 * Droplet `i` of the burst of a cell at time t: offset from the impact point (dx, dy, dz) and whether it is alive.
 * Each cycle (period) the impact point moves inside its cell (jx, jz) and the crown turns.
 */
export function dropletAt(t: number, period: number, seed: number, i: number): { alive: boolean; jx: number; jz: number; dx: number; dy: number; dz: number } {
  const dead = { alive: false, jx: 0, jz: 0, dx: 0, dy: 0, dz: 0 };
  if (!Number.isFinite(period)) return dead;
  const c = t / period + seed;
  const cyc = Math.floor(c);
  const tt = (c - cyc) * period;
  if (tt > RR.life) return dead;
  const jx = (hash1(cyc * 1.7 + seed * 91) - 0.5) * RR.jitter, jz = (hash1(cyc * 3.1 + seed * 53) - 0.5) * RR.jitter;
  const a = (i / RR.drops + hash1(cyc + seed * 17)) * Math.PI * 2;
  const vu = RR.up * (0.7 + 0.3 * hash1(cyc * 5 + i + seed));
  return { alive: true, jx, jz, dx: Math.cos(a) * RR.out * tt, dy: vu * tt - 0.5 * RR.g * tt * tt, dz: Math.sin(a) * RR.out * tt };
}

/** Only roof hits: high enough over the building's base. */
export function isRoof(yOverBase: number): boolean {
  return yOverBase >= RR.minRoof;
}
