/**
 * LAIR-COMPASS (COMBAT, claude5) — pure model, no three.js, no DOM.
 *
 * 1. Boss trail after rain (S-8c81bf3). A walking boss (one that leaves prints: COMBAT-TRACKS' BOSS_TRACKS) roams out
 *    of its lair at night and walks home. Soft wet ground keeps that walk: while the ground is wet (render fx.wet,
 *    rising in rain, drying over minutes after) the map shows a dotted trail of prints that bends through the land and
 *    ends at the lair's wake ring. Each rain lays a new trail (seed = the rain's number).
 *    - a KNOWN lair: its trail is drawn whenever the ground is wet enough;
 *    - an UNKNOWN lair: only once someone has walked within `TRAIL.foundM` of the trail («you found tracks») — then the
 *      trail shows to its end with a «?» there, so the child can follow it to a new lair. The lair mark itself still
 *      appears only by the normal rules (lair-marks.ts) once they get there.
 * 2. Lair compass (S-b2e1db4): an awake known lair beyond the minimap's reach sits on the minimap rim at its bearing.
 * 3. Shadows on snow (S-cc43c9f): bright snow washes a soft shadow out, so a shadow on snow is a touch darker.
 */

export const TRAIL = {
  /** Wetness (0..1) at which the prints begin to show and are fully clear. */
  wetOn: 0.25,
  wetFull: 0.55,
  /** How far out the boss roamed (m from the lair centre). */
  minM: 150,
  maxM: 240,
  /** Spacing of the drawn prints (m). */
  stepM: 9,
  /** Side bend of the walk as a share of its length; plus a small wobble (m). */
  bend: 0.22,
  wobbleM: 4,
  /** Walking within this of any print of an unknown lair's trail counts as finding it. */
  foundM: 30,
  /** Prints near the far end fade: the oldest part of the walk. */
  tailFade: 0.35,
} as const;

/** 0..1 how clear the prints are at this ground wetness. */
export function trailClarity(wet: number): number {
  const t = (wet - TRAIL.wetOn) / (TRAIL.wetFull - TRAIL.wetOn);
  return t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
}

/** Small stable hash → 0..1 (FNV-1a). */
export function hash01(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967296;
}

export interface TrailPoint {
  x: number;
  z: number;
  /** 0 at the far end (where the walk started) .. 1 at the lair. */
  t: number;
  /** Heading of the walk here (rad, atan2(dx, dz)) — towards the lair. */
  yaw: number;
}

/**
 * The trail of one lair for one rain: from a point `minM..maxM` out (direction from the seed) to the lair's wake ring
 * (radius + 4 m), as prints every `stepM` m along a gentle bend. `ok(x, z)` may reject points (water, map edge): a
 * rejected far end is tried again in another direction (up to 6 tries); a rejected middle print is just skipped.
 */
export function lairTrail(
  lair: { id: string; x: number; z: number; radius: number },
  rainNo: number,
  ok: (x: number, z: number) => boolean = () => true,
): TrailPoint[] {
  const key = `${lair.id}|${rainNo}`;
  let sx = 0;
  let sz = 0;
  let found = false;
  for (let k = 0; k < 6 && !found; k++) {
    const a = hash01(`${key}|a${k}`) * Math.PI * 2;
    const d = TRAIL.minM + hash01(`${key}|d${k}`) * (TRAIL.maxM - TRAIL.minM);
    sx = lair.x + Math.sin(a) * d;
    sz = lair.z + Math.cos(a) * d;
    found = ok(sx, sz);
  }
  if (!found) return [];
  const ex0 = lair.x - sx;
  const ez0 = lair.z - sz;
  const full = Math.hypot(ex0, ez0);
  const end = Math.max(0, full - (lair.radius + 4));
  if (end < TRAIL.stepM * 2) return [];
  const ux = ex0 / full;
  const uz = ez0 / full;
  // Side vector (left of the walk) and a signed bend.
  const px = -uz;
  const pz = ux;
  const bend = (hash01(`${key}|b`) * 2 - 1) * TRAIL.bend * end;
  const ph = hash01(`${key}|w`) * Math.PI * 2;
  const out: TrailPoint[] = [];
  const n = Math.floor(end / TRAIL.stepM);
  let lx = sx;
  let lz = sz;
  for (let i = 0; i <= n; i++) {
    const s = i / n;
    const along = s * end;
    // Bend: a sine arch, 0 at both ends; wobble: a slow sway.
    const side = bend * Math.sin(Math.PI * s) + TRAIL.wobbleM * Math.sin(ph + along / 23) * Math.sin(Math.PI * s);
    const x = sx + ux * along + px * side;
    const z = sz + uz * along + pz * side;
    const yaw = i === 0 ? Math.atan2(ux, uz) : Math.atan2(x - lx, z - lz);
    lx = x;
    lz = z;
    if (!ok(x, z)) continue;
    out.push({ x, z, t: s, yaw });
  }
  return out;
}

/** Print alpha along the trail: the far (oldest) part fades, scaled by how wet the ground is. */
export function printAlpha(t: number, clarity: number): number {
  const f = t >= TRAIL.tailFade ? 1 : 0.35 + 0.65 * (t / TRAIL.tailFade);
  return f * clarity;
}

/** Nearest distance (m) from a point to the trail's prints (Infinity when empty). */
export function trailDist(tr: readonly TrailPoint[], x: number, z: number): number {
  let best = Infinity;
  for (const p of tr) {
    const d = Math.hypot(p.x - x, p.z - z);
    if (d < best) best = d;
  }
  return best;
}

/** Card / chip line for a trail (RU / EN). Calm wording: the child follows tracks, nobody hunts. */
export function trailLine(name: { ru: string; en: string } | null, known: boolean, ru: boolean): string {
  if (!known || !name) return ru ? 'Свежие следы после дождя — куда они ведут?' : 'Fresh tracks after the rain — where do they lead?';
  return ru ? `Следы: ${name.ru} — ведут к логову` : `Tracks: ${name.en} — they lead to its lair`;
}

/**
 * Minimap compass: an awake known lair beyond the rim → where on the rim (heading-up, same basis as the minimap: +x right,
 * up = forward). Returns null when the lair is inside the drawn range (it is drawn as a normal mark then).
 * `rimPx` is the radius (px) of the visible rim from the centre.
 */
export function rimSpot(
  me: { x: number; z: number; yaw: number },
  lair: { x: number; z: number },
  range: number,
  rimPx: number,
): { rx: number; ry: number; dist: number } | null {
  const dx = lair.x - me.x;
  const dz = lair.z - me.z;
  const dist = Math.hypot(dx, dz);
  if (dist <= range * 0.92) return null;
  const rx = -dx * Math.cos(me.yaw) + dz * Math.sin(me.yaw);
  const rz = dx * Math.sin(me.yaw) + dz * Math.cos(me.yaw);
  const l = Math.hypot(rx, rz) || 1;
  return { rx: (rx / l) * rimPx, ry: (-rz / l) * rimPx, dist };
}

/** Distance label for the rim ring: «120 м» / «1.2 км» (RU) or "120 m" / "1.2 km". */
export function distLabel(m: number, ru: boolean): string {
  if (m < 1000) return `${Math.round(m / 10) * 10} ${ru ? 'м' : 'm'}`;
  return `${(m / 1000).toFixed(1)} ${ru ? 'км' : 'km'}`;
}

/** Shadow darkening on snow (0..1 snow cover): bosses +35 %, other creatures +18 %, never above 0.95. */
export function snowShadowAlpha(alpha: number, snow: number, boss: boolean): number {
  const s = snow <= 0 ? 0 : snow >= 1 ? 1 : snow;
  return Math.min(0.95, alpha * (1 + (boss ? 0.35 : 0.18) * s));
}
