/**
 * GFX-SKYLIFE (LIVEOPS) — «life in the sky», pure rules (no `three`; root tests import this).
 * S1 skeins: now and then a V (or an echelon line) of geese / cranes crosses high over the land along one heading,
 *    wings beating in a slow wave that runs down the formation; more at the edges of the day and in the wet season.
 * S2 murmuration: on clear evenings, a few hundred starlings swirl and fold into one cloud low over the land against the
 *    sunset, then pour down into the woods as the sun goes.
 * Both are drawn from uniforms on the GPU; the CPU only picks the plan once per skein / per evening.
 */

export type Quality = 'low' | 'medium' | 'high' | 'ultra';
export type Weather = 'clear' | 'rain' | 'storm' | 'fog';
export type Season = 'wet' | 'dry';

export const SKEIN = {
  slotS: 80, // one chance of a skein per 80 s of play
  minBirds: 7,
  maxBirds: 25,
  speed: 13, // m/s (geese cruise 13–18 m/s)
  halfPath: 330, // the formation flies from 330 m before to 330 m past its closest point
  altMin: 42,
  altMax: 78,
  offMin: 45, // closest pass to the camera, sideways
  offMax: 190,
  spacing: 2.7, // m between neighbours
  scale: 2, // drawn size ×, so a 1.7 m goose reads on a phone
} as const;
/** Birds per skein by tier: Low keeps small skeins (cheap: ~14 triangles a bird). */
export const SKEIN_MAX: Record<Quality, number> = { low: 11, medium: 17, high: 25, ultra: 25 };
export const MURM_COUNT: Record<Quality, number> = { low: 0, medium: 160, high: 300, ultra: 420 };
export const MURM = { distMin: 150, distMax: 230, altMin: 20, altMax: 34, size: [40, 14, 40] as const } as const;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Sun height 0..1 for the game clock (sky.ts: sunrise 0.25, noon 0.5, sunset 0.75). */
export function dayK(tod: number): number {
  return Math.max(0, Math.sin((tod - 0.25) * Math.PI * 2));
}

/** Chance that a slot carries a skein: day only, clear air, more at morning/evening and in the wet (migration) season. */
export function skeinChance(tod: number, season: Season, weather: Weather): number {
  if (weather !== 'clear') return 0; // rain / storm: they sit it out; fog: nothing to see
  const d = dayK(tod);
  if (d < 0.04) return 0;
  const edge = d < 0.5 ? 1 : 0.55;
  return clamp(0.32 * edge * (season === 'wet' ? 1.5 : 1), 0, 0.8);
}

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

export type SkeinPlan = {
  heading: number; // radians, direction of flight in xz (x = cos, z = sin)
  offset: number; // signed sideways distance of the path from the anchor, m
  alt: number; // above the anchor's ground, m
  count: number;
  kind: 'v' | 'line';
  half: number; // V half-angle, radians
  delay: number; // s after the slot starts
};

/** The skein of a slot (deterministic), or null when the sky stays empty. */
export function skeinPlan(slot: number, tod: number, season: Season, weather: Weather, maxBirds: number): SkeinPlan | null {
  const r = rng(Math.imul(slot | 0, 0x9e3779b1) ^ 0x5eed);
  if (r() >= skeinChance(tod, season, weather)) return null;
  const heading = r() * Math.PI * 2;
  const side = r() < 0.5 ? -1 : 1;
  const offset = side * (SKEIN.offMin + r() * (SKEIN.offMax - SKEIN.offMin));
  const alt = SKEIN.altMin + r() * (SKEIN.altMax - SKEIN.altMin);
  const count = Math.min(maxBirds, SKEIN.minBirds + Math.floor(r() * (SKEIN.maxBirds - SKEIN.minBirds + 1)));
  const kind = r() < 0.72 ? 'v' : 'line';
  const half = 0.42 + r() * 0.28;
  const delay = r() * (SKEIN.slotS - (2 * SKEIN.halfPath) / SKEIN.speed);
  return { heading, offset, alt, count, kind, half, delay: Math.max(0, delay) };
}

/** Bird i's place in the formation: [back, lateral] metres from the leader (i = 0). V arms alternate; a line is an echelon. */
export function formationSlot(kind: 'v' | 'line', i: number, half: number, spacing = SKEIN.spacing): [number, number] {
  if (i <= 0) return [0, 0];
  if (kind === 'line') return [i * spacing * 0.93, i * spacing * 0.36];
  const k = Math.ceil(i / 2);
  const side = i % 2 === 1 ? 1 : -1;
  return [k * spacing * Math.cos(half), side * k * spacing * Math.sin(half)];
}

/** Leader position at `t` s into the slot (anchor = camera xz when the slot began), and whether it is in the air. */
export function skeinLeader(p: SkeinPlan, t: number, anchor: { x: number; z: number }): { x: number; z: number; s: number; on: boolean } {
  const fx = Math.cos(p.heading),
    fz = Math.sin(p.heading);
  const s = -SKEIN.halfPath + SKEIN.speed * (t - p.delay);
  // right of the heading = (-fz, fx)
  return { x: anchor.x - fz * p.offset + fx * s, z: anchor.z + fx * p.offset + fz * s, s, on: s >= -SKEIN.halfPath && s <= SKEIN.halfPath + 40 };
}

/** Fade of the whole skein near the ends of its path (it comes out of / goes into the haze). */
export function skeinFade(s: number): number {
  return smooth(-SKEIN.halfPath, -SKEIN.halfPath + 90, s) * (1 - smooth(SKEIN.halfPath - 90, SKEIN.halfPath, s));
}

/**
 * Murmuration strength: the last of the sunset light (tod 0.655–0.749; sunset is 0.75 and the sky turns to night right after), in clear air (fog hides half of it).
 * `settle` (0..1) runs over the last part: the cloud tightens and pours down into the wood.
 */
export function murmK(tod: number, weather: Weather): { k: number; settle: number } {
  const air = weather === 'clear' ? 1 : weather === 'fog' ? 0.5 : 0;
  const k = smooth(0.655, 0.675, tod) * (1 - smooth(0.738, 0.749, tod)) * air;
  return { k, settle: smooth(0.716, 0.746, tod) };
}

/** Where tonight's murmuration swirls: toward the sunset (±50°), 150–230 m out. `sunAz` = atan2(z, x) of the sun. */
export function murmPlace(seed: number, cam: { x: number; z: number }, sunAz: number): { x: number; z: number; alt: number } {
  const r = rng(seed ^ 0x51a7);
  const az = sunAz + (r() - 0.5) * (100 * Math.PI) / 180;
  const d = MURM.distMin + r() * (MURM.distMax - MURM.distMin);
  return { x: cam.x + Math.cos(az) * d, z: cam.z + Math.sin(az) * d, alt: MURM.altMin + r() * (MURM.altMax - MURM.altMin) };
}

/** Sun azimuth in xz for the game clock (mirrors sky.ts sun placement). */
export function sunAzimuth(tod: number): number {
  const a = (tod - 0.25) * Math.PI * 2;
  return Math.atan2(Math.sin(a * 0.35) * 40, Math.cos(a) * 180);
}

/** `?skylife=0` switches both layers off. */
export function skylifeOff(search: string): boolean {
  return /[?&]skylife=0(&|$)/.test(search);
}
