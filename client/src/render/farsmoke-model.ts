/**
 * GFX-FARSMOKE (LIVEOPS) — «hearth smoke over the distant hamlets by day», pure rules (no `three`; root tests import it).
 *
 * S1 the same seeded hamlets as GFX-FARLIGHTS (so a village you saw lit at night smokes by day), plus a few lone farms,
 *    send thin smoke columns up from the GFX-HORIZON hills: a soft plume, narrow at the chimney, widening and fading as
 *    it rises, gently billowing.
 * S2 the day: fires are lit for breakfast (just after sunrise) and supper (late afternoon), a few keep going at midday;
 *    no smoke at night (the windows take over), each plume with its own hours.
 * S3 the air: the wind leans and bends the columns (all the same way: from the west); rain beats them down short and
 *    thin; fog and storm hide them; they take the haze colour of their band (the further, the paler).
 * One draw by day (a quad per plume, camera-facing round the vertical), 0 at night. `?farsmoke=0` off.
 */
import { type FarLight, farLights } from './farlights-model';

export const FS = {
  /** plume height (m) and its top width as a share of the height */
  hLo: 140,
  hHi: 260,
  widthTop: 0.42,
  /** lone farms that smoke too (of the FARLIGHTS lone farms on the near bands) */
  loneFarms: 6,
  /** peak opacity (the plumes are far away: thin and hazy) */
  alpha: 0.75,
  /** S2 game hours after sunset (sunset 0, sunrise 12, noon 18, next sunset 24): breakfast and supper windows */
  breakfast: [12.3, 15.2] as const,
  supper: [20.2, 23.6] as const,
  /** share of plumes still going at midday */
  midday: 0.3,
  /** S3: lean (plume-widths of sideways drift at the top) at no wind and full wind */
  leanLo: 0.15,
  leanHi: 1.0,
  hours: 24,
} as const;

export type Plume = {
  ring: number;
  ang: number;
  /** base height on the band (m), plume height (m) */
  y: number;
  r: number;
  h: number;
  seed: number;
  /** its own fire hours (game hours after sunset) */
  morning: [number, number];
  evening: [number, number];
  /** keeps a fire at midday */
  allDay: boolean;
};

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const frac = (x: number) => x - Math.floor(x);

export function farsmokeOff(search: string): boolean {
  return /[?&]farsmoke=0(&|$)/.test(search);
}

/** The plumes of a world: one per FARLIGHTS hamlet (at its centre) and a few of its lone farms on the near bands. */
export function plumes(seed: number, ridgeAng: number, lights: FarLight[] = farLights(seed, ridgeAng)): Plume[] {
  const out: Plume[] = [];
  const byHamlet = new Map<number, FarLight[]>();
  for (const l of lights) if (!l.glow && l.hamlet >= 0) byHamlet.set(l.hamlet, [...(byHamlet.get(l.hamlet) ?? []), l]);
  const make = (ring: number, ang: number, y: number, r: number, s: number): Plume => {
    const a = frac(s * 91.7), b = frac(s * 53.3), c = frac(s * 17.9), d = frac(s * 7.31);
    return {
      ring,
      ang,
      y,
      r: r - 2, // a little in front of its windows
      h: lerp(FS.hLo, FS.hHi, a) * (ring === 0 ? 0.85 : 1),
      seed: s,
      morning: [FS.breakfast[0] + b * 1.2, FS.breakfast[1] - (1 - b) * 1.0],
      evening: [FS.supper[0] + c * 1.4, FS.supper[1] - (1 - c) * 0.8],
      allDay: d < FS.midday,
    };
  };
  for (const [, ls] of [...byHamlet.entries()].sort((p, q) => p[0] - q[0])) {
    const ang = ls.reduce((s, l) => s + l.ang, 0) / ls.length;
    const y = Math.min(...ls.map((l) => l.y));
    out.push(make(ls[0]!.ring, ang, y, ls[0]!.r, ls[0]!.seed));
  }
  const lone = lights.filter((l) => !l.glow && l.hamlet < 0 && l.ring < 2).slice(0, FS.loneFarms);
  for (const l of lone) out.push(make(l.ring, l.ang, l.y, l.r, frac(l.seed * 3.7 + 0.13)));
  return out;
}

export const hoursAfterSunset = (tod: number) => frac(tod - 0.75) * FS.hours;
export const sunSin = (tod: number) => Math.sin((tod - 0.25) * Math.PI * 2);

const window_ = (h: number, w: readonly [number, number]) => smooth(w[0], w[0] + 0.4, h) * (1 - smooth(w[1] - 0.4, w[1], h));

/** How strong a plume is (0..1) at a time of day: breakfast and supper fires, a few at midday, none at night. */
export function smokeK(p: Plume, tod: number): number {
  const day = smooth(0.0, 0.08, sunSin(tod)); // by day only (the windows take over at night)
  const h = hoursAfterSunset(tod);
  const meal = Math.max(window_(h, p.morning), window_(h, p.evening));
  return day * Math.max(meal, p.allDay ? 0.6 : 0);
}

/** S3 the weather: [strength, height factor]. Rain beats the smoke down; fog and storm hide it. */
export function weatherSmoke(w: string | undefined): [number, number] {
  return w === 'fog' || w === 'storm' ? [0, 0] : w === 'rain' ? [0.45, 0.45] : [1, 1];
}

/** The lean at the top (in plume widths) for the game wind 0..1. */
export const lean = (wind: number) => lerp(FS.leanLo, FS.leanHi, clamp(wind, 0, 1));

/**
 * The plume's density at (u across −1..1, v up 0..1) — mirrors the GLSL. `bend` = lean in half-widths of the quad,
 * `t` seconds for the billow.
 */
export function plumeDensity(u: number, v: number, bend: number, seed: number, t: number): number {
  const centre = bend * Math.pow(v, 1.6) + 0.08 * Math.sin(v * 7 + seed * 30 + t * 0.35);
  const w = 0.07 + FS.widthTop * v;
  const x = (u - centre) / w;
  const body = Math.exp(-x * x * 2.2);
  const fade = smooth(0, 0.06, v) * Math.pow(1 - v, 1.3);
  const billow = 0.75 + 0.25 * Math.sin(v * 13 - t * 0.5 + seed * 17);
  return clamp(body * fade * billow, 0, 1);
}

const f = (x: number) => (Number.isInteger(x) ? `${x}.0` : String(x));

/** The GLSL plume density (same as `plumeDensity`). */
export const PLUME_GLSL = /* glsl */ `
float fsPlume(float u, float v, float bend, float seed, float t){
  float centre = bend*pow(v, 1.6) + 0.08*sin(v*7.0 + seed*30.0 + t*0.35);
  float w = 0.07 + ${f(FS.widthTop)}*v;
  float x = (u - centre)/w;
  float body = exp(-x*x*2.2);
  float fade = smoothstep(0.0, 0.06, v)*pow(1.0 - v, 1.3);
  float billow = 0.75 + 0.25*sin(v*13.0 - t*0.5 + seed*17.0);
  return clamp(body*fade*billow, 0.0, 1.0);
}`;
