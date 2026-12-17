/**
 * GFX-HALOS (LIVEOPS) — «rings round the sun and moon», pure rules (no `three`; root tests import this).
 *
 * H1 the 22° halo: ice crystals in thin high cloud (cirrostratus) bend light by at least 22°, so a ring of light stands
 *    22° round the sun or the moon; its inner edge is sharp and reddish, its outside fades out.
 * H2 sun dogs (parhelia): plate crystals floating flat make two bright spots level with a low sun, just outside the
 *    halo, red on the sun's side, with a faint white tail away from it.
 * H3 the corona: thin water cloud (altocumulus) diffracts the moonlight into a pale bluish aureole with a brownish-red
 *    ring a few degrees round the moon.
 * Not every day: a deterministic share of days and nights has the thin cloud (more in the wet season).
 */

export type Weather = 'clear' | 'rain' | 'storm' | 'fog';
export type Season = 'wet' | 'dry';

export const HALO = {
  /** the halo radius (rad): 22° */
  r: (22 * Math.PI) / 180,
  /** share of days / nights with thin high cloud, by season */
  cirrus: { wet: 0.35, dry: 0.15 } as const,
  /** share with thin water cloud round the moon (corona) */
  corona: { wet: 0.3, dry: 0.12 } as const,
  /** sun dogs only while the sun is below this height (rad, ~29°) */
  dogMaxEl: 0.5,
  /** the game's day length (s): one weather draw per day and per night */
  daySec: 120,
} as const;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

export function halosOff(search: string): boolean {
  return /[?&]halos=0(&|$)/.test(search);
}

/** A stable 0..1 hash of an integer and a salt. */
export function hash01(n: number, salt: number): number {
  const v = Math.sin(n * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

/** Sun height (sin) for the game clock. */
export function sunSin(tod: number): number {
  return Math.sin((tod - 0.25) * Math.PI * 2);
}

/** The visible body (the sun by day, the moon by night) as sky.ts places it: a unit vector, and whether it is the moon. */
export function bodyDir(tod: number): { d: [number, number, number]; moon: boolean } {
  const a = (tod - 0.25) * Math.PI * 2;
  const sx = Math.cos(a) * 180, sy = Math.sin(a) * 180, sz = Math.sin(a * 0.35) * 40;
  const moon = sy < 0;
  const v: [number, number, number] = moon ? [-sx, Math.max(40, -sy * 0.9 + 30), -sz] : [sx, Math.max(8, sy), sz];
  const l = Math.hypot(v[0], v[1], v[2]);
  return { d: [v[0] / l, v[1] / l, v[2] / l], moon };
}

/** Which sky period this is: one draw per game day and one per night (a night spans midnight). */
export function periodId(simTime: number, tod: number): { id: number; night: boolean } {
  const day = Math.floor(simTime / HALO.daySec);
  const night = sunSin(tod) < 0;
  const id = night && tod < 0.25 ? day * 2 - 1 : night ? day * 2 + 1 : day * 2;
  return { id, night };
}

/** How the weather lets the thin cloud show: clear 1, fog (haze) 0.6, rain or storm 0 (thick cloud hides it all). */
export function skyK(weather: Weather): number {
  return weather === 'clear' ? 1 : weather === 'fog' ? 0.6 : 0;
}

/** H1/H2/H3 strengths (0..1) for this moment. */
export function haloK(tod: number, simTime: number, weather: Weather, season: Season): { halo: number; dogs: number; corona: number } {
  const { id, night } = periodId(simTime, tod);
  const w = skyK(weather);
  if (w === 0) return { halo: 0, dogs: 0, corona: 0 };
  const s = sunSin(tod);
  const cirrus = hash01(id, 1) < HALO.cirrus[season] ? 1 : 0;
  if (!night) {
    // the sun: from a little above the horizon; dogs only while it is low
    const up = smooth(0.03, 0.1, s);
    const el = Math.asin(clamp(s, -1, 1));
    const dogs = up * (1 - smooth(HALO.dogMaxEl * 0.8, HALO.dogMaxEl, el));
    return { halo: cirrus * up * w, dogs: cirrus * dogs * w, corona: 0 };
  }
  // the moon: once the twilight is gone
  const dark = smooth(0.08, 0.2, -s);
  const water = hash01(id, 2) < HALO.corona[season] ? 1 : 0;
  return { halo: cirrus * dark * w * 0.7, dogs: 0, corona: water * dark * w };
}

/** H2: the azimuth offset of each sun dog for a sun at elevation el (rad): further out as the sun climbs. */
export function dogAz(el: number): number {
  const c = Math.max(0.2, Math.cos(el));
  return 2 * Math.asin(clamp(Math.sin(HALO.r / 2) / c, 0, 1)) * 1.04;
}

/** Angle (rad) between two unit vectors. */
export function angleBetween(a: readonly number[], b: readonly number[]): number {
  return Math.acos(clamp(a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!, -1, 1));
}
