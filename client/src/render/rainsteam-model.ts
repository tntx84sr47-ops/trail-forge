/**
 * GFX-RAINSTEAM (LIVEOPS) — «steam after rain»: the rules, pure (no three.js; rainsteam.ts and the tests use them).
 * When the sun comes out on a soaked world, the water evaporating from warm roofs, crowns and open ground shows as
 * soft wisps rising and drifting downwind, thickest right after the shower and gone as things dry. Not in rain (the
 * air is saturated and nothing warms), not in fog (that is GFX-FOGWALK), not at night (no sun to warm anything).
 */

export const RS2 = {
  /** a wisp: life (s), rise (m), drift (m over its life at wind 1), start / end size (m), peak opacity */
  life: 7,
  rise: 1.6,
  drift: 1.4,
  size0: 0.7,
  size1: 2.8,
  alpha: 0.6,
  /** ground wisps are thinner (fraction of alpha) */
  groundA: 0.5,
  /** ground wisps are flatter and lower */
  groundRise: 0.7,
  groundSize: 2.6,
  /** sources: every n-th roof cell, wisps per crown, ground wisps scattered round the camera (m) */
  roofEvery: 3,
  perCrown: 3,
  ground: 70,
  groundLo: 4,
  groundHi: 34,
  /** reach (m) and cap */
  nearM: 40,
  maxWisps: 1100,
} as const;

export function rainsteamOff(search: string): boolean {
  return /[?&]rainsteam=0\b/.test(search);
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/**
 * 0..1 how much steam: needs a soaked world (fx.wet), no rain falling, daylight and the sun up and out (clear sky);
 * an overcast or foggy sky gives none.
 */
export function steamK(wet: number, rain: number, day: number, sunY: number, weather: string): number {
  if (weather === 'fog') return 0;
  const sky = weather === 'clear' ? 1 : 0;
  return smooth(0.3, 0.8, wet) * (1 - smooth(0.02, 0.15, rain)) * smooth(0.3, 0.7, day) * smooth(0.05, 0.3, sunY) * sky;
}

/** A stable 0..1 hash. */
export function hs(n: number): number {
  const s = Math.sin(n * 91.345 + 47.853) * 43758.5453;
  return s - Math.floor(s);
}

/** Wisp at time t (life phase from its seed): rise (m), drift (m), size (m), opacity 0..1 (a soft in-out bell). */
export function wispAt(t: number, seed: number, ground: boolean): { k: number; rise: number; drift: number; size: number; a: number } {
  const k = (((t / RS2.life + seed) % 1) + 1) % 1;
  const rise = (ground ? RS2.groundRise : RS2.rise) * (1 - (1 - k) * (1 - k)); // fast off the warm surface, then slows
  const s0 = RS2.size0, s1 = ground ? RS2.groundSize : RS2.size1;
  return { k, rise, drift: RS2.drift * k, size: s0 + (s1 - s0) * k, a: smooth(0, 0.35, k) * (1 - smooth(0.5, 1, k)) };
}

/** The ground wisp spots round (cx, cz): a ring, deterministic per cell of 8 m so they stay put while you walk. */
export function groundSpots(cx: number, cz: number): { x: number; z: number; seed: number }[] {
  const gx = Math.round(cx / 8) * 8, gz = Math.round(cz / 8) * 8;
  const out = [];
  for (let i = 0; i < RS2.ground; i++) {
    const a = hs(gx * 0.13 + gz * 0.71 + i * 1.37) * Math.PI * 2;
    const r = RS2.groundLo + (RS2.groundHi - RS2.groundLo) * Math.sqrt(hs(gx * 0.29 - gz * 0.17 + i * 2.11));
    out.push({ x: gx + Math.cos(a) * r, z: gz + Math.sin(a) * r, seed: hs(i * 5.3 + gx - gz) });
  }
  return out;
}
