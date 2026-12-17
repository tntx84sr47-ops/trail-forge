/**
 * GFX-FARLIGHTS (LIVEOPS) — «lights of distant homesteads», pure rules (no `three`; root tests import this).
 *
 * F1 at dusk tiny warm window and hearth lights come on, one by one, on the GFX-HORIZON hill bands: hamlets of 3–8
 *    lights in the valleys (where the ridge line dips) on the upper flanks of the near bands (their lower part is behind
 *    the real land), lone farms, a few farms on the far range's lower flanks — never on its snowy tops. They sit on the band face (just in front of it), so nearer bands and the real land hide them.
 * F2 the evening: most go out one by one between ~3 and ~6 hours after sunset (people go to bed), a few burn all
 *    night, some come back on before dawn (early risers), all are gone once the sun is up.
 * F3 the air: distant points flicker faintly (scintillation), the bigger hamlets have a soft glow over them, fog hides
 *    them, rain and storm dim them, the second band is dimmer than the first.
 * Deterministic per world seed and following the bands like a sky layer. 1 draw at night, 0 by day. `?farlights=0` off.
 */
import { RINGS, ridgeHeight } from './horizon-model';

export const FL = {
  /** hamlets and lone farms per world */
  hamlets: 16,
  lone: 22,
  /** hamlets on the first (nearest) band vs the second */
  firstShare: 0.6,
  /** lights per hamlet */
  hamletMin: 3,
  hamletMax: 8,
  /** a hamlet's spread: angle (rad) and height fraction */
  spreadAng: 0.012,
  spreadF: 0.06,
  /** height on the band as a share of the crest there: the near bands show only their upper part over the real land */
  fLo: 0.5,
  fHi: 0.9,
  /** lone farms on the lower flanks of the far range (below its snow) */
  rangeFarms: 8,
  rangeLo: 0.25,
  rangeHi: 0.5,
  /** the lights stand this far in front of their band (m) */
  inset: 4,
  /** core point size (px at pixel ratio 1) and the glow's */
  sizeLo: 2.4,
  sizeHi: 3.8,
  glowSize: 22,
  glowA: 0.2,
  /** a hamlet gets a glow from this many lights */
  glowFrom: 5,
  /** F2: hours after sunset when a light goes out (a share stays all night), early risers' hours */
  offLo: 3,
  offHi: 6,
  allNight: 0.28,
  early: 0.3,
  earlyLo: 10.2,
  earlyHi: 11.4,
  /** the game's night: sunset at tod .75, sunrise at .25 — a 'day' of 24 game hours */
  hours: 24,
} as const;

export type FarLight = {
  ring: number;
  ang: number;
  /** height on the band face (m) and the radius (m) */
  y: number;
  r: number;
  size: number;
  col: [number, number, number];
  /** the sun height (sin) below which it comes on at dusk */
  onSun: number;
  /** hours after sunset when it goes out (Infinity: all night) */
  offH: number;
  /** hours after sunset when an early riser lights it again (Infinity: no) */
  earlyH: number;
  /** a glow over a hamlet (not a window) */
  glow: boolean;
  /** its hamlet (−1: a lone farm) */
  hamlet: number;
  seed: number;
};

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function farlightsOff(search: string): boolean {
  return /[?&]farlights=0(&|$)/.test(search);
}

function rng(seed: number): () => number {
  let s = (seed ^ 0x9e3779b9) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Lamp colour: candle / hearth (≈1900 K) to oil lamp (≈2700 K), display space. */
export function lampColor(t: number): [number, number, number] {
  return [1, lerp(0.58, 0.8, t), lerp(0.24, 0.52, t)];
}

/** Every light of a world (seed) round its horizon bands; `ridgeAng` as the horizon uses it. */
export function farLights(seed: number, ridgeAng: number): FarLight[] {
  const r = rng(seed * 31 + 7);
  const out: FarLight[] = [];
  const crest = (ring: number, ang: number) => ridgeHeight(seed, ring, ang, ridgeAng);
  const one = (ring: number, ang: number, f: number, glow: boolean, hamlet = -1): FarLight => {
    const R = RINGS[ring]!.radius - FL.inset;
    return {
      ring,
      ang,
      y: f * crest(ring, ang),
      r: R,
      size: glow ? FL.glowSize : lerp(FL.sizeLo, FL.sizeHi, r()),
      col: lampColor(r()),
      onSun: lerp(0.05, -0.12, r()),
      offH: r() < FL.allNight ? Infinity : lerp(FL.offLo, FL.offHi, r()),
      earlyH: r() < FL.early ? lerp(FL.earlyLo, FL.earlyHi, r()) : Infinity,
      glow,
      hamlet,
      seed: r(),
    };
  };
  // hamlets: in a valley — of three tries, the place where the ridge line is lowest
  for (let h = 0; h < FL.hamlets; h++) {
    const ring = r() < FL.firstShare ? 0 : 1;
    let best = 0, bestH = Infinity;
    for (let k = 0; k < 3; k++) {
      const a = r() * Math.PI * 2;
      const c = crest(ring, a);
      if (c < bestH) { bestH = c; best = a; }
    }
    const n = FL.hamletMin + Math.floor(r() * (FL.hamletMax - FL.hamletMin + 1));
    const f0 = lerp(FL.fLo, FL.fHi - 0.1, r());
    for (let i = 0; i < n; i++) {
      out.push(one(ring, best + (r() * 2 - 1) * FL.spreadAng, clamp(f0 + (r() * 2 - 1) * FL.spreadF, FL.fLo - 0.05, FL.fHi), false, h));
    }
    if (n >= FL.glowFrom) {
      const g = one(ring, best, f0 + 0.02, true, h);
      g.offH = Infinity; // the glow follows its hamlet: see litK
      g.earlyH = Infinity;
      out.push(g);
    }
  }
  // lone farms anywhere on the lower flanks of the two near bands
  for (let i = 0; i < FL.lone; i++) out.push(one(r() < 0.65 ? 0 : 1, r() * Math.PI * 2, lerp(FL.fLo, FL.fHi, r()), false));
  for (let i = 0; i < FL.rangeFarms; i++) out.push(one(2, r() * Math.PI * 2, lerp(FL.rangeLo, FL.rangeHi, r()), false));
  return out;
}

/** Sun height (sin) for the game clock, as sky.ts. */
export const sunSin = (tod: number) => Math.sin((tod - 0.25) * Math.PI * 2);

/** Game hours since sunset (sunset tod .75 = 0 h … sunrise tod .25 = 12 h). */
export const hoursAfterSunset = (tod: number) => ((((tod - 0.75) % 1) + 1) % 1) * FL.hours;

/** How lit a light is (0..1) at a time of day: on at dusk, out after bedtime, early risers before dawn, off by day. */
export function litK(l: FarLight, tod: number): number {
  const s = sunSin(tod);
  const dusk = smooth(l.onSun + 0.02, l.onSun - 0.02, s); // comes on as the sun sinks past its own height
  const h = hoursAfterSunset(tod);
  const night = h < 13 ? 1 : 0; // the 12 night hours (and a margin) — by day `dusk` is 0 anyway
  const evening = Number.isFinite(l.offH) ? 1 - smooth(l.offH, l.offH + 0.25, h) : 1; // all night: never goes out
  const early = Number.isFinite(l.earlyH) ? smooth(l.earlyH, l.earlyH + 0.25, h) : 0;
  return dusk * night * Math.max(evening, early);
}

/** The weather's say (fog swallows them, rain and storm dim them). */
export function weatherK(w: string | undefined): number {
  return w === 'fog' ? 0 : w === 'storm' ? 0.2 : w === 'rain' ? 0.35 : 1;
}

/** The band's own dimming (the further band is hazier). */
export const ringK = (ring: number) => (ring === 0 ? 1 : ring === 1 ? 0.78 : 0.6);

/** A hamlet glow's brightness: the share of its windows still lit (computed by the caller), softened. */
export const glowK = (litShare: number) => FL.glowA * Math.sqrt(clamp(litShare, 0, 1));
