/**
 * GFX-MOON (LIVEOPS) — «a real moon», pure rules (no `three`; root tests import this).
 *
 * M1 phases: new → crescent → quarter → gibbous → full and back over a 29.5-game-day cycle from the save's clock. The
 *    lit side faces where the sun went: west (−x) while waxing (evening moon), east (+x) while waning.
 * M2 the disc: the real near-side maria (the dark 'face'), bright ray craters, a soft terminator, a faint ashen
 *    earthshine on the dark part.
 * M3 dark new-moon nights: the moon's light (`illum`) sets how much it washes out stars and the Milky Way.
 */

export type V3 = [number, number, number];

export const MOON = {
  /** synodic month in game days */
  synodic: 29.53,
  /** the game's day length (s) (DAY_SEC in shared/building.ts) */
  daySec: 120,
  /** a new save starts a few days after new moon: a waxing crescent in the first evenings */
  startAge: 0.12,
  /** the dark part's earthshine brightness and opacity */
  earthshine: 0.09,
} as const;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

export function moonOff(search: string): boolean {
  return /[?&]moon=0(&|$)/.test(search);
}

/** The moon's age 0..1 (0 new, 0.25 first quarter, 0.5 full, 0.75 last quarter) at a game clock (seconds). */
export function moonAge(simTime: number): number {
  const a = simTime / MOON.daySec / MOON.synodic + MOON.startAge;
  return a - Math.floor(a);
}

/** The lit fraction of the disc (0 new … 1 full). */
export function illum(age: number): number {
  return (1 - Math.cos(age * Math.PI * 2)) / 2;
}

/** The phase name (for QA and the journal), English and Russian. */
export function phaseName(age: number): { en: string; ru: string } {
  const i = Math.floor(((age + 1 / 16) % 1) * 8);
  const N = [
    ['New moon', 'Новолуние'],
    ['Waxing crescent', 'Растущий серп'],
    ['First quarter', 'Первая четверть'],
    ['Waxing gibbous', 'Растущая луна'],
    ['Full moon', 'Полнолуние'],
    ['Waning gibbous', 'Убывающая луна'],
    ['Last quarter', 'Последняя четверть'],
    ['Waning crescent', 'Убывающий серп'],
  ] as const;
  const [en, ru] = N[i]!;
  return { en, ru };
}

/**
 * The direction the sunlight comes from at the moon (unit), for a moon seen in direction `m` (unit, from the viewer).
 * Full: from behind the viewer (−m); new: from behind the moon (+m); quarters: from the side, west while waxing.
 */
export function lightDir(m: V3, age: number): V3 {
  const waxing = age < 0.5;
  const phi = Math.PI * Math.abs(1 - 2 * age); // 0 at full, π at new
  const s: V3 = [waxing ? -1 : 1, -0.25, 0];
  const k = dot(s, m);
  const side = norm([s[0] - m[0] * k, s[1] - m[1] * k, s[2] - m[2] * k]);
  const c = Math.cos(phi), n = Math.sin(phi);
  return norm([-m[0] * c + side[0] * n, -m[1] * c + side[1] * n, -m[2] * c + side[2] * n]);
}

/** The near-side maria on the disc (x right, y up, radius 1): centre, radii, darkness. From the real Moon's face. */
export const MARIA: { name: string; x: number; y: number; rx: number; ry: number; k: number }[] = [
  { name: 'Oceanus Procellarum', x: -0.6, y: 0.08, rx: 0.26, ry: 0.42, k: 0.8 },
  { name: 'Mare Imbrium', x: -0.28, y: 0.45, rx: 0.27, ry: 0.22, k: 1 },
  { name: 'Mare Serenitatis', x: 0.2, y: 0.42, rx: 0.15, ry: 0.15, k: 1 },
  { name: 'Mare Tranquillitatis', x: 0.35, y: 0.14, rx: 0.2, ry: 0.17, k: 1 },
  { name: 'Mare Crisium', x: 0.7, y: 0.3, rx: 0.1, ry: 0.12, k: 1 },
  { name: 'Mare Fecunditatis', x: 0.58, y: -0.14, rx: 0.12, ry: 0.17, k: 0.9 },
  { name: 'Mare Nectaris', x: 0.37, y: -0.27, rx: 0.08, ry: 0.08, k: 0.9 },
  { name: 'Mare Vaporum', x: 0.02, y: 0.26, rx: 0.08, ry: 0.06, k: 0.8 },
  { name: 'Mare Nubium', x: -0.2, y: -0.33, rx: 0.17, ry: 0.13, k: 0.8 },
  { name: 'Mare Humorum', x: -0.52, y: -0.38, rx: 0.09, ry: 0.09, k: 0.9 },
  { name: 'Mare Frigoris', x: 0.0, y: 0.73, rx: 0.42, ry: 0.06, k: 0.75 },
];

/** Bright young craters: Tycho with its long rays, Copernicus, Kepler, Aristarchus. */
export const CRATERS: { name: string; x: number; y: number; r: number; rays: number }[] = [
  { name: 'Tycho', x: -0.12, y: -0.72, r: 0.035, rays: 1 },
  { name: 'Copernicus', x: -0.33, y: 0.18, r: 0.04, rays: 0.5 },
  { name: 'Kepler', x: -0.6, y: 0.12, r: 0.022, rays: 0.3 },
  { name: 'Aristarchus', x: -0.73, y: 0.4, r: 0.02, rays: 0.2 },
];

/** How dark the maria make a point of the disc (0 highland … 1 deep mare). */
export function mariaAt(x: number, y: number): number {
  let d = 0;
  for (const m of MARIA) {
    const q = Math.hypot((x - m.x) / m.rx, (y - m.y) / m.ry);
    d = Math.max(d, m.k * clamp((1.15 - q) / 0.35, 0, 1));
  }
  return d;
}

/** The lit-side brightness of a disc point with sphere normal `n` under light `l` (0 dark … 1). */
export function litAt(n: V3, l: V3): number {
  const c = dot(n, l);
  const t = clamp((c + 0.03) / 0.18, 0, 1);
  return t * t * (3 - 2 * t) * (0.55 + 0.45 * Math.sqrt(Math.max(c, 0)));
}
