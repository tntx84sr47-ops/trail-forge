/**
 * GFX-DEWWEBS (LIVEOPS) — «dew-covered orb spider webs at dawn»: the rules, pure (no three.js; dewwebs.ts and the tests
 * use them). Decorative orb webs (25–40 cm across) strung between tall grass stems 0.45–0.85 m above the meadow round the
 * camera, on a deterministic world grid (the same web stays in the same place); their dew beads glitter toward a low
 * sun. Dew forms in the cool of the night, so the webs show best from the pre-dawn twilight to ~2 h after sunrise, again
 * at dusk, in fog and after rain; by a dry day only a faint silk glint is left, none at night, a storm tears them.
 */
import type { CragEnv } from './crags-model.ts';

export type Weather = 'clear' | 'rain' | 'storm' | 'fog';

export const DW = {
  /** world grid cell (m): at most one web per cell */
  cell: 4.5,
  /** share of cells that hold a web */
  share: 0.55,
  /** how far round the camera (m); the far ones fade from fadeLo */
  reach: 22,
  fadeLo: 15,
  /** at most this many webs (nearest first) */
  max: 48,
  /** web radius (m): 25–40 cm across */
  rLo: 0.125,
  rHi: 0.2,
  /** web centre above the ground (m) */
  hLo: 0.45,
  hHi: 0.85,
  /** no webs in deep woods (the sun never reaches them there) */
  woodMax: 0.7,
  /** too steep for meadow grass (height change over 1 m) */
  slopeMax: 0.55,
  /** a dry day still shows a faint silk glint */
  dayK: 0.16,
  /** dew lingers this many game hours after the rain stops (half-life) */
  wetHalfH: 1.5,
  /** game seconds per day (shared DAY_SEC) */
  daySec: 120,
} as const;

export function dewwebsOff(search: string): boolean {
  return /[?&]dewwebs=0\b/.test(search);
}

/** Deterministic 0..1 hash of an integer cell and a salt. */
export function cellHash(ix: number, iz: number, salt: number): number {
  const v = Math.sin(ix * 127.1 + iz * 311.7 + salt * 74.7) * 43758.5453;
  return v - Math.floor(v);
}

/** Hours from sunrise (tod .25), signed: -6..18 (negative = before dawn). */
export function hoursFromSunrise(tod: number): number {
  const h = ((((tod - 0.25) % 1) + 1) % 1) * 24;
  return h > 18 ? h - 24 : h;
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * How much dew the webs carry (0..1) by the clock, the weather and the after-rain wetness `wet` (0..1):
 * the dawn peak from the pre-dawn twilight to 1.5 h after sunrise, fading by 3 h; the evening dew from ~1.5 h before
 * sunset; a dry day keeps dayK; fog soaks them; rain beads them; a storm tears them (0); none in the dark of night.
 */
export function dewK(tod: number, weather: Weather, wet = 0): number {
  if (weather === 'storm') return 0;
  const h = hoursFromSunrise(tod);
  const dark = h < -1.2 || h > 13.2; // the night: nothing to light them
  if (dark) return 0;
  const twilight = smooth(-1.2, -0.3, h) * (1 - smooth(12.3, 13.2, h));
  const dawn = 1 - smooth(1.5, 3, h);
  const dusk = smooth(10.4, 11.8, h) * 0.55;
  let k = Math.max(DW.dayK, dawn, dusk);
  if (weather === 'fog') k = Math.max(k, 0.95);
  if (weather === 'rain') k = Math.max(k, 0.75);
  k = Math.max(k, Math.min(1, wet) * 0.85);
  return Math.min(1, k) * twilight;
}

/** The after-rain wetness: up fast while it rains (or in fog), then halving every DW.wetHalfH game hours. */
export function wetStep(prev: number, weather: Weather, dtSec: number): number {
  const hours = (dtSec / DW.daySec) * 24;
  if (weather === 'rain' || weather === 'storm') return Math.min(1, prev + hours * 2);
  return prev * Math.pow(0.5, hours / DW.wetHalfH);
}

/**
 * How bright the beads and silk shine for a viewer looking along `view` (unit) with the sun along `sun` (unit, toward the
 * sun): water drops and silk scatter forward, so a web against a low sun blazes and one with the sun behind you barely
 * shows (a small glory remains); a sun below the horizon only gives the sky's soft light.
 */
export function glintK(view: readonly number[], sun: readonly number[]): number {
  const cos = view[0]! * sun[0]! + view[1]! * sun[1]! + view[2]! * sun[2]!;
  const up = smooth(-0.03, 0.06, sun[1]!);
  const fwd = smooth(-0.2, 0.97, cos);
  return 0.22 + up * (0.18 + 1.6 * fwd * fwd);
}

export type Web = { x: number; y: number; z: number; yaw: number; tilt: number; r: number; seed: number; d: number };

/** The ground rules a web needs: the CragEnv of the v2 world (or any such height/ok/density/keep). */
export type WebGround = Pick<CragEnv, 'height' | 'ok' | 'density' | 'keep'>;

/** The webs round (cx, cz), nearest first, at most DW.max: deterministic per world seed and cell. */
export function webs(seed: number, cx: number, cz: number, g: WebGround, reach: number = DW.reach): Web[] {
  const out: Web[] = [];
  const c = DW.cell, s = seed % 997;
  const i0 = Math.floor((cx - reach) / c), i1 = Math.floor((cx + reach) / c);
  const j0 = Math.floor((cz - reach) / c), j1 = Math.floor((cz + reach) / c);
  for (let i = i0; i <= i1; i++) {
    for (let j = j0; j <= j1; j++) {
      if (cellHash(i, j, s + 1) > DW.share) continue;
      const x = (i + 0.15 + 0.7 * cellHash(i, j, s + 2)) * c;
      const z = (j + 0.15 + 0.7 * cellHash(i, j, s + 3)) * c;
      const d = Math.hypot(x - cx, z - cz);
      if (d > reach) continue;
      if (!g.ok(x, z) || g.density(x, z) > DW.woodMax) continue;
      if (g.keep.some((k) => Math.hypot(x - k.x, z - k.z) < k.r)) continue;
      const y0 = g.height(x, z);
      if (Math.abs(g.height(x + 0.5, z) - g.height(x - 0.5, z)) > DW.slopeMax || Math.abs(g.height(x, z + 0.5) - g.height(x, z - 0.5)) > DW.slopeMax) continue;
      const r = DW.rLo + (DW.rHi - DW.rLo) * cellHash(i, j, s + 4);
      out.push({
        x, z, d, r,
        y: y0 + DW.hLo + (DW.hHi - DW.hLo) * cellHash(i, j, s + 5),
        yaw: cellHash(i, j, s + 6) * Math.PI,
        tilt: (cellHash(i, j, s + 7) - 0.5) * 0.5, // orb webs hang within ~15° of the vertical
        seed: cellHash(i, j, s + 8),
      });
    }
  }
  out.sort((a, b) => a.d - b.d);
  return out.slice(0, DW.max);
}

/**
 * The orb web in GLSL (the same rules as webMask below): `p` in web radii, the hub at 0; returns
 * (silk, bead site) where silk is the thread distance in web radii and the bead site a 0..1 hash of the nearest bead slot.
 * Radials (14–26), a capture spiral of ~13 turns, a free zone round the hub, a ragged rim and three anchor threads.
 */
export const WEB_GLSL = /* glsl */ `
float dwH(float n){ return fract(sin(n*127.1)*43758.5453); }
// distance (web radii) from p to the nearest thread; bead = the hashed slot of the nearest bead on that thread
float dwSilk(vec2 p, float seed, out float bead, out float along){
  float rho = length(p), th = atan(p.y, p.x);
  float N = floor(14. + 12.*dwH(seed*7.1));
  float rim = .9 + .05*sin(th*3. + seed*20.) + .025*sin(th*5. + seed*9.);
  float hub = .14 + .04*dwH(seed*3.3);
  bead = 0.; along = 0.;
  float best = 9.;
  // radials
  float sa = th*N/6.2831853 + dwH(seed*5.7);
  float ka = abs(fract(sa) - .5);
  float dr = ka*6.2831853/N*rho;
  if (rho < rim) { best = dr; along = rho*14.; bead = dwH(floor(sa) + floor(rho*14.)*13. + seed*31.); }
  // capture spiral (archimedean), only between the free zone and the rim
  float gap = (rim - hub - .06)/13.;
  float sp = (rho - hub - .06)/gap - th/6.2831853;
  float ds = abs(fract(sp) - .5)*gap;
  if (rho > hub + .06 && rho < rim && ds < best) { best = ds; along = th*rho*24.; bead = dwH(floor(sp)*7. + floor(th*rho*24.)*3. + seed*17.); }
  // the hub's dense mat and the rim frame
  if (rho < hub*.55) best = min(best, .004);
  float dfr = abs(rho - rim);
  if (dfr < best) { best = dfr; along = th*30.; bead = dwH(floor(th*30.) + seed*11.); }
  // three anchor threads out to the stems
  for (int k = 0; k < 3; k++) {
    float a = seed*6.2831853 + float(k)*2.1 + .3*dwH(seed + float(k));
    vec2 dir = vec2(cos(a), sin(a));
    float t = dot(p, dir);
    if (t > rim*.9) {
      float dd = length(p - dir*t);
      if (dd < best) { best = dd; along = t*10.; bead = dwH(floor(t*10.) + float(k)*5. + seed*3.); }
    }
  }
  return best;
}`;
