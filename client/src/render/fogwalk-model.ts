/**
 * GFX-FOGWALK (LIVEOPS) — «fog you walk through»: the rules, pure (no three.js; fogwalk.ts and the tests use them).
 * In fog, soft billows drift across the ground round the camera: near ones pass in front of the hero, far ones veil the
 * land, so the eye reads depth in the fog. They move downwind (the wind blows east, as GFX-FARSMOKE's smoke leans) and
 * live in a box that wraps round the camera, so none ever pops in. In the calm dawn mist (GFX-FOGSKY's `mist`) they are
 * fewer, thinner and lower. Never a wall on the screen: a billow fades out before the camera reaches it.
 */
export const FW = {
  /** billows: on High / Medium (none on Low) */
  countHi: 56,
  countMed: 36,
  /** the box they wrap in round the camera (m, a side) and the reach they fade out toward */
  box: 84,
  fadeLo: 30,
  reach: 40,
  /** near fade (m): gone within nearLo, full from nearHi */
  nearLo: 3.5,
  nearHi: 9,
  /** size: width and height (m) in fog; the mist's are lower */
  wLo: 10,
  wHi: 24,
  hLo: 3,
  hHi: 8,
  mistH: 0.4,
  /** peak opacity of one billow: fog, dawn mist */
  alphaFog: 0.6,
  alphaMist: 0.26,
  /** drift speed (m/s) at no wind and at full wind */
  driftLo: 0.25,
  driftHi: 2.6,
} as const;

export function fogwalkOff(search: string): boolean {
  return /[?&]fogwalk=0\b/.test(search);
}

/** Deterministic 0..1 hash. */
export function h01(i: number, salt: number): number {
  const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

export type Billow = { bx: number; bz: number; w: number; h: number; seed: number };

/** The billows' fixed parts: a base place in the box, a size, a seed. */
export function billows(n: number): Billow[] {
  const out: Billow[] = [];
  for (let i = 0; i < n; i++) {
    out.push({
      bx: h01(i, 1) * FW.box,
      bz: h01(i, 2) * FW.box,
      w: FW.wLo + (FW.wHi - FW.wLo) * h01(i, 3),
      h: FW.hLo + (FW.hHi - FW.hLo) * h01(i, 4),
      seed: h01(i, 5),
    });
  }
  return out;
}

/** a mod b into [0, b) */
const wrap = (a: number, b: number) => ((a % b) + b) % b;

/**
 * Where a billow is now: its base place drifted downwind by `drift` metres (x east), wrapped into the box centred on
 * the camera (cx, cz). Returns world x, z and its distance from the camera.
 */
export function place(b: Billow, drift: number, cx: number, cz: number): { x: number; z: number; d: number } {
  const half = FW.box / 2;
  const x = cx + wrap(b.bx + drift - cx + half, FW.box) - half;
  const z = cz + wrap(b.bz + drift * 0.35 - cz + half, FW.box) - half; // a little from the south too
  return { x, z, d: Math.hypot(x - cx, z - cz) };
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** 0..1 how much a billow at distance d shows: gone near the camera and at the reach (and at the box's wrap). */
export function distFade(d: number): number {
  return smooth(FW.nearLo, FW.nearHi, d) * (1 - smooth(FW.fadeLo, FW.reach, d));
}

/** Drift speed (m/s) for the game's wind 0..1. */
export function driftSpeed(wind: number): number {
  return FW.driftLo + (FW.driftHi - FW.driftLo) * clamp01(wind);
}

/** The billow's look for the fog / mist amounts: opacity and a height scale. */
export function look(fog: number, mist: number): { alpha: number; hk: number } {
  const alpha = Math.max(fog * FW.alphaFog, mist * FW.alphaMist);
  const hk = fog >= mist ? 1 : FW.mistH;
  return { alpha, hk };
}
