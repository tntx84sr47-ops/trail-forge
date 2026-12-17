/**
 * GFX-STARFINDER (LIVEOPS) — «a kids' star atlas», pure rules (no `three`; root tests import this).
 *
 * S1 on a clear dark night, when the camera looks up into the sky, the real constellation figures (d3-celestial,
 *    BSD-3: the 22 major + 24 well-known ones) fade in as faint lines between the real GFX-REALSKY stars. Each line stops
 *    short of its stars so the stars stay sharp points (as in star-chart apps).
 * S2 names in the player's language (RU / EN): the constellations at their centres, the brightest stars beside them.
 *    Only what is on screen and above the horizon, at most `NV.maxLabels`, brightest / most famous first.
 * S3 the pointer: the Big Dipper's two end stars (Merak → Dubhe) point five times their gap to Polaris, the north
 *    star — a dashed guide with «North / Север» under Polaris, the oldest way-finding trick there is.
 * The sky turns exactly like nightsky.ts (skyMatrix, the season's sky). One line draw, no lights, DOM labels.
 * `?starfinder=0` off.
 */
import { FIGURES, NAMED_STARS, POINTER } from './data/constellations';
import { PLANETS, type V3, apply, celestial, darkK, outerPlanet, venusDir, venusElong, venusVis } from './nightsky-model';

export const SF = {
  /** look-up gate: the camera's forward.y (sin of its elevation) where the atlas starts / is full */
  lookLo: 0.1,
  lookHi: 0.3,
  /** each line stops this far (deg) short of its stars */
  gapDeg: 0.9,
  /** line brightness at full, and the pointer's */
  lineA: 0.42,
  pointerA: 0.5,
  /** the pointer's dash length (deg) */
  dashDeg: 1.6,
  /** names on screen at once */
  maxLabels: 18,
  /** labels and lines fade below this height above the horizon (forward-y of the direction) */
  horizonLo: 0.04,
  horizonHi: 0.14,
} as const;

const D = Math.PI / 180;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
/** spherical interpolation between two unit vectors */
export function slerp(a: V3, b: V3, t: number): V3 {
  const c = clamp(dot(a, b), -1, 1);
  const w = Math.acos(c);
  if (w < 1e-6) return a;
  const s = Math.sin(w);
  const ka = Math.sin((1 - t) * w) / s, kb = Math.sin(t * w) / s;
  return norm([a[0] * ka + b[0] * kb, a[1] * ka + b[1] * kb, a[2] * ka + b[2] * kb]);
}
export const angDeg = (a: V3, b: V3) => Math.acos(clamp(dot(a, b), -1, 1)) / D;
const cel10 = (ra10: number, dec10: number) => celestial(ra10 / 10, dec10 / 10);

export function starfinderOff(search: string): boolean {
  return /[?&]starfinder=0(&|$)/.test(search);
}

/** How much the atlas shows (0..1): dark sky × clear weather × the camera looking up. */
export function atlasK(tod: number, weather: string | undefined, forwardY: number): number {
  const w = weather === 'clear' || weather === undefined ? 1 : 0; // fog hides the stars too (GFX-FOGSKY veils the sky)
  return smooth(0.4, 0.9, darkK(tod)) * w * smooth(SF.lookLo, SF.lookHi, forwardY);
}

/** Near the horizon (thick air, hills) the atlas fades: by a direction's world y. */
export const horizonK = (y: number) => smooth(SF.horizonLo, SF.horizonHi, y);

/** A segment pulled in by `gap` degrees at both ends (null if it is too short to draw). */
export function shorten(a: V3, b: V3, gap: number = SF.gapDeg): [V3, V3] | null {
  const len = angDeg(a, b);
  if (len <= gap * 2.4) return null;
  return [slerp(a, b, gap / len), slerp(a, b, 1 - gap / len)];
}

/** All figure segments as unit vectors in the celestial frame (flat: x,y,z of a, then of b). */
export function figureSegments(): Float32Array {
  const out: number[] = [];
  for (const f of FIGURES) {
    for (let i = 0; i + 3 < f.seg.length; i += 4) {
      const s = shorten(cel10(f.seg[i]!, f.seg[i + 1]!), cel10(f.seg[i + 2]!, f.seg[i + 3]!));
      if (s) out.push(...s[0], ...s[1]);
    }
  }
  return new Float32Array(out);
}

/** S3: Merak → Dubhe, carried on to Polaris (about 5× their gap), as dashes; the celestial frame. */
export function pointerSegments(): Float32Array {
  const dubhe = cel10(...POINTER.dubhe), polaris = cel10(...POINTER.polaris);
  const out: number[] = [];
  const s = shorten(dubhe, polaris, 2.2)!;
  const len = angDeg(s[0], s[1]);
  const n = Math.max(1, Math.floor(len / (SF.dashDeg * 2)));
  for (let i = 0; i < n; i++) {
    const t0 = (i * 2 * SF.dashDeg) / len, t1 = Math.min(1, t0 + SF.dashDeg / len);
    out.push(...slerp(s[0], s[1], t0), ...slerp(s[0], s[1], t1));
  }
  return new Float32Array(out);
}

/** How many Merak–Dubhe gaps it is from Dubhe to Polaris (the rhyme says «about five»). */
export function pointerRatio(): number {
  const merak = cel10(...POINTER.merak), dubhe = cel10(...POINTER.dubhe), polaris = cel10(...POINTER.polaris);
  return angDeg(dubhe, polaris) / angDeg(merak, dubhe);
}

export type Label = { key: string; en: string; ru: string; d: V3; kind: 'figure' | 'star' | 'north' | 'planet'; rank: number };

/** Every label in the celestial frame, most important first (rank: lower is shown first). */
export function labels(): Label[] {
  const out: Label[] = [];
  out.push({ key: 'north', en: 'Polaris · North', ru: 'Полярная · Север', d: cel10(...POINTER.polaris), kind: 'north', rank: 0 });
  for (const s of NAMED_STARS) {
    if (s.hip === 11767) continue; // Polaris has the north label
    out.push({ key: `s${s.hip}`, en: s.en, ru: s.ru, d: cel10(s.ra, s.dec), kind: 'star', rank: 1 + Math.max(0, s.mag + 1.5) / 3 });
  }
  for (const f of FIGURES) out.push({ key: f.id, en: f.en, ru: f.ru, d: cel10(f.ra, f.dec), kind: 'figure', rank: f.rank === 1 ? 0.5 : 1.6 });
  return out.sort((a, b) => a.rank - b.rank);
}

export type Shown = { key: string; x: number; y: number; a: number };

/**
 * Picks the labels to draw: `project` maps a celestial direction to the screen (null when behind the camera / off
 * screen) and gives its world height; labels too close to an already placed one are dropped (no overlaps).
 */
export function pickLabels(
  all: readonly Label[],
  project: (d: V3) => { x: number; y: number; wy: number } | null,
  minPx = 54,
  max: number = SF.maxLabels,
): Shown[] {
  const shown: Shown[] = [];
  for (const l of all) {
    if (shown.length >= max) break;
    const p = project(l.d);
    if (!p) continue;
    const a = horizonK(p.wy);
    if (a < 0.05) continue;
    if (shown.some((s) => Math.hypot(s.x - p.x, s.y - p.y) < minPx)) continue;
    shown.push({ key: l.key, x: p.x, y: p.y, a });
  }
  return shown;
}

const PLANET_RU: Record<string, string> = { Jupiter: 'Юпитер', Saturn: 'Сатурн', Mars: 'Марс' };

/** The transpose of a row-major 3×3 (the sky matrix is a rotation: its transpose takes the world back to the sky). */
const applyT = (m: number[], v: V3): V3 => [
  m[0]! * v[0] + m[3]! * v[1] + m[6]! * v[2],
  m[1]! * v[0] + m[4]! * v[1] + m[7]! * v[2],
  m[2]! * v[0] + m[5]! * v[1] + m[8]! * v[2],
];

/**
 * GFX-STARFINDER-2: the planets, where GFX-REALSKY draws them, as labels in the celestial frame of sky matrix `m`.
 * Venus is the evening star east of the sun (elongation > 0), the morning star west of it, and has no label while lost
 * in the sun's glare. They wander, so this is rebuilt every frame the atlas shows (4 entries).
 */
export function planetLabels(tod: number, simTime: number, m: number[]): Label[] {
  const out: Label[] = [];
  const el = venusElong(simTime);
  if (venusVis(el) > 0.5) {
    const ev = el > 0;
    out.push({
      key: ev ? 'venus-e' : 'venus-m',
      en: ev ? 'Venus · evening star' : 'Venus · morning star',
      ru: ev ? 'Венера · вечерняя звезда' : 'Венера · утренняя звезда',
      d: applyT(m, venusDir(tod, simTime)),
      kind: 'planet',
      rank: 0.2,
    });
  }
  PLANETS.outer.forEach((q, i) => {
    out.push({ key: q.name, en: q.name, ru: PLANET_RU[q.name] ?? q.name, d: outerPlanet(i, simTime), kind: 'planet', rank: q.mag < 0 ? 0.6 : 1.1 });
  });
  return out;
}

/** The fixed labels and this moment's planets, most important first. */
export function allLabels(fixed: readonly Label[], tod: number, simTime: number, m: number[]): Label[] {
  return [...fixed, ...planetLabels(tod, simTime, m)].sort((a, b) => a.rank - b.rank);
}

/** for tests: a planet label's world direction (what nightsky.ts draws) */
export const worldOf = (m: number[], d: V3): V3 => apply(m, d);

/** GFX-STARFINDER-3: distances (m) sampled along a view ray for the terrain horizon check */
export const RAY_STEPS = [25, 50, 90, 150, 240, 380, 600] as const;

/** Is the sky in direction `dir` (world, unit) hidden behind the ground as seen from `eye`? A few height samples. */
export function hiddenByTerrain(eye: V3, dir: V3, heightAt: (x: number, z: number) => number, steps: readonly number[] = RAY_STEPS): boolean {
  if (dir[1] > 0.5) return false; // steep up: no hill in this world reaches it
  for (const s of steps) {
    if (heightAt(eye[0] + dir[0] * s, eye[2] + dir[2] * s) > eye[1] + dir[1] * s) return true;
  }
  return false;
}
