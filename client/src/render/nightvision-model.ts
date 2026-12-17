/**
 * GFX-NIGHTVISION (LIVEOPS) — «the night as the eye sees it», pure rules (no `three`; root tests import this).
 *
 * N1 moonlight follows the moon's phase (GFX-MOON): a full moon throws a bright, silver key light with crisp shadows;
 *    a new-moon night is lit by starlight and skyglow — a dimmer, cooler key light and softer shadows. The sky's
 *    ambient light (hemisphere) barely moves, so a new-moon night stays readable for a 9-year-old and a toddler.
 *    Under rain / storm clouds the moon hardly matters and the key light (moon shadows) is muted.
 * N2 the painted night panorama (sky_night.jpg) carries blurry fake stars and an invented Milky Way that fight the real
 *    GFX-REALSKY sky. Once, when it loads, it is low-passed into a smooth, starless glow (box-filter halving → a wrapped
 *    blur on a tiny grid → smooth upscale): the gradient, horizon glow and colour stay, the points vanish.
 * N3 the night sky dome is brighter under a full moon (blue moonlit sky) and darker at new moon (stars pop).
 * Zero extra draws or passes; the cleaned panorama is smaller than the original (512×128 instead of 2048×512).
 * `?nightvision=0` restores the old night.
 */

export type Weather = 'clear' | 'rain' | 'storm' | 'fog';
export type V3 = [number, number, number];

export const NV = {
  /** multiplier on sky.ts's night key light (0.7) at new and full moon */
  keyNew: 0.55,
  keyFull: 1.12,
  /** multiplier on the hemisphere (ambient) light at new and full moon: almost flat (kid-safe) */
  ambNew: 0.88,
  ambFull: 1.06,
  /** key light colour: starlight / skyglow at new moon, silver at full moon (linear-ish sRGB 0..1) */
  colNew: [0.55, 0.63, 0.86] as V3,
  colFull: [0.8, 0.85, 0.95] as V3,
  /** night panorama weight at new and full moon (the dome's brightness) */
  skyNew: 0.72,
  skyFull: 1.08,
  /** the cleaned panorama: halve down to this grid, blur it (wrapping in u), upscale to the output size */
  grid: [64, 16] as const,
  blurPasses: 2,
  out: [512, 128] as const,
} as const;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function nightvisionOff(search: string): boolean {
  return /[?&]nightvision=0(&|$)/.test(search);
}

/** How deep in the night we are: sky.ts's own nightK (1 − smooth(0, .1, sun height)). */
export function nightK(tod: number): number {
  const day = Math.max(0, Math.sin((tod - 0.25) * Math.PI * 2));
  return 1 - smooth(0, 0.1, day);
}

/** How much of the moon's light gets through the weather (1 clear sky … 0.15 storm). */
export function clearK(w: Weather | string | undefined): number {
  return w === 'storm' ? 0.15 : w === 'rain' ? 0.3 : w === 'fog' ? 0.55 : 1;
}

/** The moon's lit fraction (0 new … 1 full) from its age; same as moon-model.illum (kept local: no cross-import). */
export function lit(age: number): number {
  return (1 - Math.cos(age * Math.PI * 2)) / 2;
}

export type Moonlight = { key: number; amb: number; col: V3; sky: number; k: number };

/**
 * The night light for a moon age, time of day and weather. `key`, `amb` and `sky` are multipliers on what sky.ts set;
 * `col` is the key light's colour to blend towards with weight `k` (= nightK: nothing changes in daylight).
 * The light follows the perceived brightness: a quarter moon gives ~1/10 of the full moon's light, so the curve is
 * steeper than the lit fraction (lit^1.5), but the game's range is squeezed so no night is ever too dark to play.
 */
export function moonlight(age: number, tod: number, weather: Weather | string | undefined): Moonlight {
  const k = nightK(tod);
  const c = clearK(weather);
  const m = Math.pow(lit(age), 1.5); // perceived: the full moon is far brighter than two quarters
  const keyPhase = lerp(NV.keyNew, NV.keyFull, m);
  // under clouds the phase hardly matters and moon shadows fade
  const keyCloud = lerp(0.6, keyPhase, c);
  const ambPhase = lerp(NV.ambNew, NV.ambFull, m);
  const amb = lerp(1, ambPhase, c);
  const skyPhase = lerp(NV.skyNew, NV.skyFull, m);
  const sky = lerp(1, skyPhase, c);
  const col: V3 = [0, 1, 2].map((i) => lerp(NV.colNew[i]!, NV.colFull[i]!, m)) as V3;
  return { key: lerp(1, keyCloud, k), amb: lerp(1, amb, k), sky: lerp(1, sky, k), col, k };
}

/** One pass of a 3×3 box blur on an RGBA grid, wrapping across u (x) and clamping in v (y). */
export function blurWrap(src: Uint8ClampedArray | number[], w: number, h: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      for (let ch = 0; ch < 4; ch++) {
        let s = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const yy = clamp(y + dy, 0, h - 1);
          for (let dx = -1; dx <= 1; dx++) {
            const xx = (x + dx + w) % w;
            s += src[(yy * w + xx) * 4 + ch]!;
          }
        }
        out[(y * w + x) * 4 + ch] = Math.round(s / 9);
      }
    }
  }
  return out;
}

/** The sizes for the box-filter halving chain from an image down to the grid (each step at most halves). */
export function halvingChain(w: number, h: number, gw: number = NV.grid[0], gh: number = NV.grid[1]): [number, number][] {
  const steps: [number, number][] = [];
  let cw = w, ch = h;
  while (cw > gw || ch > gh) {
    cw = Math.max(gw, Math.ceil(cw / 2));
    ch = Math.max(gh, Math.ceil(ch / 2));
    steps.push([cw, ch]);
    if (steps.length > 16) break;
  }
  return steps;
}

/** How spiky a grid is: the largest amount any pixel's luma rises above its 3×3 neighbours' mean (0..255). */
export function maxSpike(px: Uint8ClampedArray | number[], w: number, h: number): number {
  const L = (i: number) => 0.2126 * px[i * 4]! + 0.7152 * px[i * 4 + 1]! + 0.0722 * px[i * 4 + 2]!;
  let best = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) s += L((y + dy) * w + ((x + dx + w) % w));
      best = Math.max(best, L(y * w + x) - s / 8);
    }
  }
  return best;
}
