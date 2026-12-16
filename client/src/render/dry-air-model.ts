/**
 * GFX-DRY-AIR (LIVEOPS) — «the dry season in the air», pure rules (no `three`; root tests import this).
 * D1 dust devils: on hot, clear, calm-to-breezy dry-season middays the sun-baked steppe throws up whirls of dust — a
 *    twisting column, wider at the top, with a swirling skirt at the ground, that wanders downwind, grows and dies
 *    within half a minute or so (real dust devils: metres to tens of metres tall, seconds to minutes long).
 * D2 thistledown: in the dry season, on open ground, seed tufts float by on the wind round the camera, bright when
 *    the sun is behind them.
 */

export type Quality = 'low' | 'medium' | 'high' | 'ultra';
export type Weather = 'clear' | 'rain' | 'storm' | 'fog';
export type Season = 'wet' | 'dry';

export const DEVIL = {
  slotS: 45, // a chance per lane every 45 s
  lifeMin: 25,
  lifeMax: 45,
  distMin: 40,
  distMax: 160,
  hMin: 14,
  hMax: 30,
  rBase: 0.7,
  rTopMin: 3.5,
  rTopMax: 7,
  driftMin: 1.5, // m/s along the wind
  driftMax: 3.5,
  tries: 10, // candidate spots tested against the steppe ground
} as const;
/** Lanes (devils at once) and particles per devil by tier. */
export const DEVIL_LANES: Record<Quality, number> = { low: 0, medium: 1, high: 2, ultra: 2 };
export const DEVIL_PARTS: Record<Quality, number> = { low: 0, medium: 130, high: 190, ultra: 240 };
export const DOWN_COUNT: Record<Quality, number> = { low: 0, medium: 24, high: 40, ultra: 60 };
export const DOWN = { r: 12, ahead: 8, yMin: 0.4, yMax: 5 } as const;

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

/**
 * How likely a devil is per slot: dry season, clear sky, the hot hours (strongest early afternoon, tod ~0.55), light to
 * moderate wind (a strong wind tears the column apart; dead calm still lets them form). 0..0.55.
 */
export function devilChance(tod: number, season: Season, weather: Weather, wind: number): number {
  if (season !== 'dry' || weather !== 'clear') return 0;
  const hot = smooth(0.38, 0.47, tod) * (1 - smooth(0.6, 0.67, tod));
  const w = Number.isFinite(wind) ? wind : 0;
  const air = 1 - smooth(0.6, 1.0, w);
  return clamp(0.55 * hot * air, 0, 0.55);
}

export type DevilPlan = {
  angle: number; // bearing from the camera at birth
  dist: number;
  life: number; // s
  h: number;
  rTop: number;
  spin: 1 | -1; // either way round (dust devils have no preferred spin)
  drift: number; // m/s
  delay: number; // s into the slot
  seed: number;
};

export function devilPlan(slot: number, lane: number, tod: number, season: Season, weather: Weather, wind: number): DevilPlan | null {
  const r = rng(Math.imul(slot | 0, 0x9e3779b1) ^ Math.imul(lane + 1, 0x85ebca6b) ^ 0xd057);
  if (r() >= devilChance(tod, season, weather, wind)) return null;
  const life = DEVIL.lifeMin + r() * (DEVIL.lifeMax - DEVIL.lifeMin);
  return {
    angle: r() * Math.PI * 2,
    dist: DEVIL.distMin + r() * (DEVIL.distMax - DEVIL.distMin),
    life,
    h: DEVIL.hMin + r() * (DEVIL.hMax - DEVIL.hMin),
    rTop: DEVIL.rTopMin + r() * (DEVIL.rTopMax - DEVIL.rTopMin),
    spin: r() < 0.5 ? -1 : 1,
    drift: DEVIL.driftMin + r() * (DEVIL.driftMax - DEVIL.driftMin),
    delay: r() * Math.max(0, DEVIL.slotS - life),
    seed: r(),
  };
}

/** Candidate birth spots for a plan: the planned bearing first, then turned round the circle. */
export function devilSpots(p: DevilPlan, cam: { x: number; z: number }): { x: number; z: number }[] {
  const out: { x: number; z: number }[] = [];
  for (let i = 0; i < DEVIL.tries; i++) {
    const a = p.angle + i * 2.39996; // golden angle
    const d = p.dist * (1 - 0.06 * i);
    out.push({ x: cam.x + Math.cos(a) * d, z: cam.z + Math.sin(a) * d });
  }
  return out;
}

/** Life envelope 0..1: spins up over the first 20 %, holds, collapses over the last 25 %. */
export function devilEnvelope(t: number, life: number): number {
  if (t <= 0 || t >= life) return 0;
  const u = t / life;
  return smooth(0, 0.2, u) * (1 - smooth(0.75, 1, u));
}

/** Where the foot of the column is at `t`: drifting downwind with a slow wander across it. */
export function devilFoot(
  start: { x: number; z: number },
  t: number,
  windDir: { x: number; y: number },
  drift: number,
  seed: number,
): { x: number; z: number } {
  const wander = Math.sin(t * 0.21 + seed * 20) * 6 + Math.sin(t * 0.47 + seed * 9) * 2.5;
  return { x: start.x + windDir.x * drift * t - windDir.y * wander, z: start.z + windDir.y * drift * t + windDir.x * wander };
}

/** Radius of the column at height fraction hf: a narrow foot opening into a wide, loose top. Mirrors DEVIL_VERT. */
export function devilRadius(hf: number, rTop: number): number {
  return DEVIL.rBase + (rTop - DEVIL.rBase) * Math.pow(clamp(hf, 0, 1), 1.3);
}

/** Thistledown: dry season, day, no rain; more in wind; only out in the open (woods 0 = open … 1 = forest). */
export function downK(tod: number, season: Season, weather: Weather, wind: number, woods: number): number {
  if (season !== 'dry' || weather === 'rain' || weather === 'storm') return 0;
  const day = smooth(0.29, 0.34, tod) * (1 - smooth(0.7, 0.74, tod));
  const w = Number.isFinite(wind) ? wind : 0;
  return clamp(day * (0.35 + 0.65 * smooth(0.1, 0.7, w)) * (1 - clamp(woods, 0, 1)), 0, 1);
}

/** `?dryair=0` switches both layers off. */
export function dryAirOff(search: string): boolean {
  return /[?&]dryair=0(&|$)/.test(search);
}
