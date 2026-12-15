/**
 * BOSS-GROUND-MARKS (COMBAT, claude5): a physical boss blow leaves a mark on the ground shaped like its telegraph, so a
 * fought-over lair looks fought over. Pure, seeded layout; client/src/combat/boss-marks.ts draws it (one instanced mesh).
 *
 * - scuff  (cone sweeps: antler, drill, claw, vine, sabre, mud slam, heavy step, tail sweep): torn gouges along an arc
 *   across the swept reach, clods thrown to the outside;
 * - furrow (strip charges and lunges: charge, wood slam, mud wave, dive, shell spin, step / water lunge): one gouged line
 *   the length of the strip, clods along both lips;
 * - pits   (hoof strips: stamp, hoof wave, rock shower): a row of small craters left and right of the line;
 * - crater (circle slams: stomp, guardian slam, sink, shell bump): a dark bowl, radial cracks, a ring of clods.
 * Calls and magic (bugle, moon call, spore cloud, mist wave, storm ring, command, net cast, core pulse, wing gust) and the
 * water-only Il leave nothing. A mark holds MARKS.holdS then fades over MARKS.fadeS.
 *
 * BOSS-GROUND-MARKS-2: ordinary mobs' physical blows leave SMALL marks (MOB_MARK_OF, `small`: about half the size, fewer
 * pieces); a mark laid inside a boss lair is a scar that holds LAIR_SCAR_S. Mobs have their own budget (MARKS.maxMobMarks).
 */

export type MarkKind = 'scuff' | 'furrow' | 'pits' | 'crater';

/** Attack id → mark (null = none). Attack ids are unique per meaning across data/bosses.json. */
export const MARK_OF: Record<string, MarkKind | null> = {
  antler_sweep: 'scuff', drill_sweep: 'scuff', claw_sweep: 'scuff', vine_sweep: 'scuff', sabre_sweep: 'scuff',
  mud_slam: 'scuff', heavy_step: 'scuff', tail_sweep: 'scuff', coil: null,
  charge: 'furrow', wood_slam: 'furrow', mud_wave: 'furrow', dive: 'furrow', shell_spin: 'furrow', step_lunge: 'furrow',
  water_lunge: 'furrow', thorn_line: 'furrow',
  stamp: 'pits', hoof_wave: 'pits', rock_shower: 'pits',
  stomp: 'crater', guardian_slam: 'crater', sink: 'crater', shell_bump: 'crater',
  bugle: null, moon_call: null, spore_cloud: null, mist_wave: null, storm_ring: null, command: null, net_cast: null,
  core_pulse: null, wing_gust: null, tail_splash: null, water_charge: null, boat_bump: null,
};

export const markOf = (attack: string | null | undefined): MarkKind | null => (attack ? (MARK_OF[attack] ?? null) : null);

export const MARKS = { holdS: 90, fadeS: 30, cap: 900, maxMarks: 24, maxMobMarks: 12, range: 160 } as const;

/** A mark inside a boss lair (allLairs radius) stays this long: the arena looks fought over for a while. */
export const LAIR_SCAR_S = 480;

/** Mob id → the small mark its blow leaves (by the creature, not the attack id: the data gives every mob one attack). */
export const MOB_MARK_OF: Record<string, MarkKind | null> = {
  touched_boar: 'furrow', // a short charge gouge
  shadow_leaper: 'scuff', // the pounce lands and slides
  touched_wolf: 'scuff', // paws dig in on the lunge
  touched_gator: 'scuff', // the tail and belly drag on the snap
  artel_thug: 'scuff', // boots braced for the shield bash
  murk_guardian: 'crater', // the small guardian's slam
  murk_mole: 'crater', // popping out of the ground leaves a hole and clods
};
export const mobMarkOf = (mobId: string): MarkKind | null => MOB_MARK_OF[mobId] ?? null;

/** One flat oval of a mark: centre, yaw (long axis along atan2(dx, dz)), size, tone 0 = the dark dent … 1 = a thrown clod / torn snow. */
export interface MarkPiece { x: number; z: number; yaw: number; w: number; l: number; tone: number }

export interface MarkIn { kind: MarkKind; x: number; z: number; yaw: number; radius: number; length: number; angle?: number; seed: number; /** a mob's blow: ~half size, fewer pieces */ small?: boolean }

function rng(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

/** A stable seed from a boss uid and its attack counter. */
export function markSeed(uid: string, n: number): number {
  let h = 2166136261 ^ n;
  for (let i = 0; i < uid.length; i++) h = Math.imul(h ^ uid.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** The pieces of one mark, in world x/z (seeded: the same blow always looks the same). */
export function markPieces(m: MarkIn): MarkPiece[] {
  const r = rng(m.seed);
  const out: MarkPiece[] = [];
  const fx = Math.sin(m.yaw), fz = Math.cos(m.yaw); // forward
  const rx = fz, rz = -fx; // right
  const k = m.small ? 0.5 : 1; // piece size
  const at = (f: number, s: number) => ({ x: m.x + fx * f + rx * s, z: m.z + fz * f + rz * s });
  if (m.kind === 'scuff') {
    const reach = Math.max(m.radius, m.length) * 0.8;
    const half = Math.min(m.angle ?? 1.2, 2.6) / 2;
    const n = m.small ? 7 + Math.floor(r() * 3) : 12 + Math.floor(r() * 5);
    for (let i = 0; i < n; i++) {
      const a = -half + (2 * half * (i + r() * 0.6)) / n;
      const d = reach * (0.55 + r() * 0.4);
      const p = { x: m.x + Math.sin(m.yaw + a) * d, z: m.z + Math.cos(m.yaw + a) * d };
      out.push({ ...p, yaw: m.yaw + a + Math.PI / 2 + (r() - 0.5) * 0.5, w: (0.22 + r() * 0.18) * k, l: (0.8 + r() * 0.7) * k, tone: 0 });
    }
    for (let i = 0; i < (m.small ? 5 : 10); i++) {
      const a = -half + 2 * half * r();
      const d = reach * (0.98 + r() * 0.25);
      out.push({ x: m.x + Math.sin(m.yaw + a) * d, z: m.z + Math.cos(m.yaw + a) * d, yaw: r() * Math.PI, w: 0.14 + r() * 0.12, l: 0.16 + r() * 0.14, tone: 1 });
    }
  } else if (m.kind === 'furrow') {
    const L = Math.max(m.small ? 1 : 2, m.length);
    const w = m.small ? Math.max(0.18, m.radius * 0.16) : Math.max(0.35, m.radius * 0.32);
    for (let f = 0.6; f < L; f += 0.55) {
      const p = at(f, (r() - 0.5) * 0.12);
      out.push({ ...p, yaw: m.yaw + (r() - 0.5) * 0.08, w: w * (0.85 + r() * 0.3), l: 0.95 * (m.small ? 0.7 : 1), tone: 0 });
      if (r() < 0.75) {
        const side = r() < 0.5 ? -1 : 1;
        const q = at(f + (r() - 0.5) * 0.4, side * (w * 0.75 + r() * 0.5));
        out.push({ ...q, yaw: r() * Math.PI, w: 0.12 + r() * 0.14, l: 0.15 + r() * 0.15, tone: 1 });
      }
    }
  } else if (m.kind === 'pits') {
    const L = Math.max(2, m.length);
    const n = Math.max(4, Math.round(L / 1.3));
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1;
      const p = at(1 + ((L - 1) * (i + 0.5)) / n, side * m.radius * 0.18);
      const s = 0.45 + r() * 0.2;
      out.push({ ...p, yaw: m.yaw, w: s, l: s * 1.15, tone: 0 });
      for (let k = 0; k < 3; k++) {
        const a = r() * Math.PI * 2;
        out.push({ x: p.x + Math.sin(a) * s * 0.85, z: p.z + Math.cos(a) * s * 0.85, yaw: a, w: 0.1 + r() * 0.08, l: 0.12 + r() * 0.08, tone: 1 });
      }
    }
  } else {
    const R = m.small ? Math.max(0.45, m.radius * 0.3) : Math.max(1.2, m.radius * 0.55);
    out.push({ x: m.x, z: m.z, yaw: r() * Math.PI, w: R * 1.1, l: R * 1.2, tone: 0 });
    const cracks = 7 + Math.floor(r() * 3);
    for (let i = 0; i < cracks; i++) {
      const a = (Math.PI * 2 * (i + r() * 0.5)) / cracks;
      const len = R * (0.55 + r() * 0.5);
      const d = R * 0.5 + len * 0.5;
      out.push({ x: m.x + Math.sin(a) * d, z: m.z + Math.cos(a) * d, yaw: a, w: 0.09 + r() * 0.06, l: len, tone: 0 });
    }
    for (let i = 0; i < (m.small ? 8 : 14); i++) {
      const a = r() * Math.PI * 2, d = R * (0.75 + r() * 0.55);
      out.push({ x: m.x + Math.sin(a) * d, z: m.z + Math.cos(a) * d, yaw: a, w: 0.13 + r() * 0.12, l: 0.15 + r() * 0.13, tone: 1 });
    }
  }
  return out;
}

/** 1 while fresh, then linearly to 0 over the fade (a mark melts into the ground / under new snow). */
export const markAlpha = (age: number, hold: number = MARKS.holdS): number => (age <= hold ? 1 : Math.max(0, 1 - (age - hold) / MARKS.fadeS));
export const markGone = (age: number, hold: number = MARKS.holdS): boolean => age >= hold + MARKS.fadeS;

/** How long a mark at (x, z) holds: a scar inside any lair circle lasts LAIR_SCAR_S. */
export function markHold(x: number, z: number, lairs: readonly { x: number; z: number; radius: number }[]): number {
  return lairs.some((l) => (x - l.x) ** 2 + (z - l.z) ** 2 <= (l.radius * 1.1) ** 2) ? LAIR_SCAR_S : MARKS.holdS;
}

/** Ground the mark is torn into: snow (white-blue), mud (Tinnik / wet), earth. RGB 0..1: [dent, clod]. */
export const MARK_TINT = {
  earth: [[0.15, 0.11, 0.07], [0.33, 0.25, 0.16]],
  mud: [[0.14, 0.11, 0.08], [0.27, 0.21, 0.14]],
  snow: [[0.4, 0.48, 0.6], [0.98, 0.99, 1]], // blue shadow in the torn dent, bright thrown clumps
} as const;
export type MarkGround = keyof typeof MARK_TINT;

/** Rain wears marks out faster (mud slumps back), like WORLD's W91 prints. */
export const markWear = (weather: string | undefined): number => (weather === 'storm' ? 2.2 : weather === 'rain' ? 1.6 : 1);
