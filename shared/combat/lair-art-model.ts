/**
 * LAIR-ART (COMBAT) — what stands at each open-world boss lair in the world (pure, deterministic layout).
 *
 * Before: a surface arena was empty grass. The boss appeared out of nothing when someone came close, and the MAP-LAIRS
 * marks pointed to a spot with nothing to see. Now every lair has its own landmark, readable from afar:
 * - boss_breakwood (spirit of the windfall): storm-felled trunks lying in one fall direction + snapped stumps;
 * - boss_murk_guardian: a ring of dark standing stones, each leaning a little, the gaps facing the path in;
 * - boss_squall: wind-bent dead trees and scattered rocks, all leaning downwind (one direction);
 * - boss_white_elk: a stone cairn, shed antlers at its foot and pale frost stones;
 * - boss_lost_lights_turtle: a big shell-backed boulder and small lantern posts.
 * Everything stands on the arena rim (RIM_IN..RIM_OUT × radius) so the fight floor stays clear; the "heart" (cairn,
 * shell, the tallest stone) sits on the rim at one seeded angle. Once the boss has been finished, wildflower tufts
 * (`flowers`) grow around the heart: the lair is at peace (a calm cue in every mode).
 * The client builds the meshes (client/src/combat/lair-art.ts) and puts every piece on the terrain.
 */

export type LairPropKind = 'log' | 'stump' | 'stone' | 'deadtree' | 'rock' | 'cairn' | 'antler' | 'shell' | 'lantern' | 'flower';

export interface LairProp {
  k: LairPropKind;
  /** World position (m). */
  x: number;
  z: number;
  /** Heading (rad, 0 = +z). Logs lie along it, dead trees / stones lean toward it. */
  yaw: number;
  /** Size factor (1 = the kind's base size). */
  s: number;
  /** Lean from upright (rad): dead trees, standing stones. */
  lean: number;
  /** Colour variation 0..1 (the client mixes two tones). */
  tone: number;
}

export const RIM_IN = 0.72;
export const RIM_OUT = 1.08;
/** The lair art is drawn within this distance (m) of the camera. */
export const LAIR_ART_RANGE = 260;

/** Small deterministic PRNG (mulberry32) seeded from the lair id. */
function rng(id: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface LairArt {
  id: string;
  /** The arena centre (the boss's spot). */
  centre: { x: number; z: number };
  radius: number;
  /** The heart of the landmark (cairn / shell / tallest stone). */
  heart: { x: number; z: number };
  props: LairProp[];
  /** Shown only once the boss has been finished. */
  flowers: LairProp[];
}

/** The landmark of one lair (same id + place + radius → same layout, on every device and after every reload). */
export function lairArt(l: { id: string; x: number; z: number; radius: number }): LairArt {
  const r = rng(l.id);
  const R = Math.max(8, l.radius);
  const heartA = r() * Math.PI * 2;
  const wind = r() * Math.PI * 2; // fall / lean direction (Breakwood, Squall)
  const at = (ang: number, f: number) => ({ x: l.x + Math.sin(ang) * R * f, z: l.z + Math.cos(ang) * R * f });
  const rimF = () => RIM_IN + r() * (RIM_OUT - RIM_IN);
  const props: LairProp[] = [];
  const add = (k: LairPropKind, p: { x: number; z: number }, yaw: number, s: number, lean = 0) =>
    props.push({ k, x: p.x, z: p.z, yaw, s, lean, tone: r() });
  /** n pieces spread along the rim, avoiding the heart's own arc. */
  const spread = (n: number, put: (ang: number) => void) => {
    for (let i = 0; i < n; i++) {
      const ang = heartA + 0.45 + ((Math.PI * 2 - 0.9) * (i + r() * 0.7)) / n;
      put(ang);
    }
  };
  const heart = at(heartA, 0.92);
  switch (l.id) {
    case 'boss_breakwood':
      add('stump', heart, r() * 6.28, 1.5);
      spread(9, (a) => add('log', at(a, rimF()), wind + (r() - 0.5) * 0.5, 0.8 + r() * 0.6));
      spread(6, (a) => add('stump', at(a, rimF()), r() * 6.28, 0.7 + r() * 0.6));
      break;
    case 'boss_murk_guardian':
      add('stone', heart, heartA + Math.PI, 1.5, 0.06);
      for (let i = 1; i < 11; i++) {
        const a = heartA + (i * Math.PI * 2) / 11 + (r() - 0.5) * 0.12;
        add('stone', at(a, 0.95 + (r() - 0.5) * 0.06), a + Math.PI + (r() - 0.5) * 0.6, 0.8 + r() * 0.5, 0.05 + r() * 0.18);
      }
      break;
    case 'boss_squall':
      add('deadtree', heart, wind, 1.4, 0.32);
      spread(7, (a) => add('deadtree', at(a, rimF()), wind + (r() - 0.5) * 0.25, 0.8 + r() * 0.5, 0.22 + r() * 0.2));
      spread(10, (a) => add('rock', at(a, rimF()), r() * 6.28, 0.5 + r() * 0.9));
      break;
    case 'boss_white_elk':
      add('cairn', heart, r() * 6.28, 1.3);
      for (let i = 0; i < 3; i++) {
        const a = heartA + (r() - 0.5) * 0.35;
        add('antler', at(a, 0.92 - 0.06 - r() * 0.05), r() * 6.28, 0.9 + r() * 0.3);
      }
      spread(11, (a) => add('rock', at(a, rimF()), r() * 6.28, 0.4 + r() * 0.8));
      break;
    case 'boss_lost_lights_turtle':
      add('shell', heart, heartA, 1.4); // the head looks out of the lair, toward whoever comes
      spread(6, (a) => add('lantern', at(a, 0.98), a + Math.PI, 1));
      spread(7, (a) => add('rock', at(a, rimF()), r() * 6.28, 0.4 + r() * 0.6));
      break;
    default:
      add('cairn', heart, 0, 1);
  }
  const flowers: LairProp[] = [];
  for (let i = 0; i < 26; i++) {
    const a = r() * Math.PI * 2;
    const d = 1.6 + r() * 4.2;
    flowers.push({ k: 'flower', x: heart.x + Math.sin(a) * d, z: heart.z + Math.cos(a) * d, yaw: r() * 6.28, s: 0.7 + r() * 0.6, lean: 0, tone: r() });
  }
  return { id: l.id, centre: { x: l.x, z: l.z }, radius: R, heart, props, flowers };
}

/** LAIR-ART-2: far LOD — beyond LAIR_ART_RANGE and up to this (m) a known lair shows as one low silhouette. */
export const LAIR_FAR_RANGE = 700;

/** LAIR-ART-2: how each lair's landmark comes alive while its boss is awake. */
export type LairFxKind = 'swirl' | 'mist' | 'fall' | 'glitter' | 'rise';
export const LAIR_FX: Readonly<Record<string, { kind: LairFxKind; n: number; size: number; color: string; opacity: number }>> = {
  boss_squall: { kind: 'swirl', n: 140, size: 0.35, color: '#c9bfa8', opacity: 0.85 },
  boss_murk_guardian: { kind: 'mist', n: 46, size: 9, color: '#8d96a3', opacity: 0.22 },
  boss_breakwood: { kind: 'fall', n: 90, size: 0.48, color: '#d08a3a', opacity: 0.95 },
  boss_white_elk: { kind: 'glitter', n: 110, size: 0.32, color: '#e9f6ff', opacity: 1 },
  boss_lost_lights_turtle: { kind: 'rise', n: 48, size: 0.6, color: '#ffd27a', opacity: 1 },
};

/** Stable per-particle random 0..1. */
const hash = (i: number, k: number) => {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/**
 * LAIR-ART-2: where particle `i` of an awake lair is at time `t` (s) — a closed form of time, so nothing is stored,
 * every device shows the same motion and a frame skip never bunches the particles. `y` is metres above the ground
 * under (x, z); `b` is brightness 0..1 (twinkle / fade).
 */
export function lairFxAt(a: LairArt, i: number, t: number, wind = 0, wet = false): { x: number; z: number; y: number; b: number } {
  const w = Math.max(0, Math.min(1.5, Number.isFinite(wind) ? wind : 0)); // state.wind (~0.05..0.8), along +x
  const fx = LAIR_FX[a.id];
  const r1 = hash(i, 1);
  const r2 = hash(i, 2);
  const r3 = hash(i, 3);
  switch (fx?.kind) {
    case 'swirl': {
      // grit swirling around the dead trees: an orbit around the heart, faster low down, rising and falling
      // LAIR-ART-3: the column leans downwind (+x) with height and spins faster in a strong wind
      const rad = 2 + r1 * 11;
      const ang = r2 * Math.PI * 2 + t * (1.6 - rad * 0.08) * (1 + w);
      const y = 0.8 + r3 * 4 + Math.sin(t * 0.9 + r1 * 9) * 0.6;
      return { x: a.heart.x + Math.sin(ang) * rad + w * y * 1.4, z: a.heart.z + Math.cos(ang) * rad, y, b: 1 };
    }
    case 'mist': {
      // low mist drifting slowly between the standing stones (inside the ring, along it)
      const ang = r1 * Math.PI * 2 + t * 0.025 * (r2 > 0.5 ? 1 : -1);
      const rad = a.radius * (0.35 + r2 * 0.6);
      return { x: a.centre.x + Math.sin(ang) * rad, z: a.centre.z + Math.cos(ang) * rad, y: 0.6 + r3 * 1.2 + Math.sin(t * 0.3 + r1 * 7) * 0.25, b: 0.7 + 0.3 * Math.sin(t * 0.4 + r3 * 6) };
    }
    case 'fall': {
      // leaves and bark chips falling around the windfall, fluttering; each loops on its own 5–8 s cycle.
      // LAIR-ART-4: wet (rain / storm) leaves are heavy — they fall about twice as fast, nearly straight, and darker
      const T = wet ? 2.4 + r3 * 1.4 : 5 + r3 * 3;
      const sway = wet ? 0.18 : 0.7;
      const u = (t / T + r1) % 1;
      const ang = r2 * Math.PI * 2;
      const rad = 1 + r1 * a.radius * 0.45;
      return {
        x: a.heart.x + Math.sin(ang) * rad + Math.sin(t * 2.1 + r3 * 9) * sway,
        z: a.heart.z + Math.cos(ang) * rad + Math.cos(t * 1.7 + r2 * 9) * sway,
        y: 9 * (1 - u),
        b: (u < 0.9 ? 1 : (1 - u) * 10) * (wet ? 0.55 : 1),
      };
    }
    case 'glitter': {
      // frost glitter hanging in the air around the cairn, twinkling
      const ang = r1 * Math.PI * 2;
      const rad = 1.5 + r2 * 9;
      return { x: a.heart.x + Math.sin(ang) * rad, z: a.heart.z + Math.cos(ang) * rad, y: 0.4 + r3 * 4 + Math.sin(t * 0.6 + r1 * 5) * 0.3, b: Math.max(0, Math.sin(t * (3 + r2 * 4) + r3 * 20)) };
    }
    case 'rise': {
      // small lights rising from the lanterns and fading
      const lamps = a.props.filter((p) => p.k === 'lantern');
      const l = lamps.length ? lamps[i % lamps.length]! : { x: a.heart.x, z: a.heart.z };
      const T = 4 + r3 * 3;
      const u = (t / T + r1) % 1;
      return { x: l.x + Math.sin(t * 1.3 + r2 * 9) * 0.5 * u, z: l.z + Math.cos(t * 1.1 + r3 * 9) * 0.5 * u, y: 1.8 + u * 7, b: 1 - u };
    }
    default:
      return { x: a.heart.x, z: a.heart.z, y: 1, b: 0 };
  }
}

/** LAIR-ART-3: the Murk Guardian's mist — thicker in fog, and a faint mist lingers between the stones in fog while it sleeps. */
export function mistOpacity(weather: string, awake: boolean): number {
  if (awake) return weather === 'fog' ? 0.4 : 0.22;
  return weather === 'fog' ? 0.18 : 0;
}

/** LAIR-ART-3: the finish burst of a lair (seconds, particles). */
export const BURST_SEC = 4;
export const BURST_N = 70;

/**
 * LAIR-ART-3: particle `i` of the finish burst `age` s after the boss was calmed (gentle: petals and warm motes rising
 * and spreading from the heart) or beaten (Hardcore: dust thrown up and settling). Closed form; b = 0 once over.
 */
export function lairBurstAt(a: LairArt, i: number, age: number, gentleWorld: boolean): { x: number; z: number; y: number; b: number } {
  const u = Math.max(0, Math.min(1, age / BURST_SEC));
  const r1 = hash(i, 11);
  const r2 = hash(i, 12);
  const r3 = hash(i, 13);
  const ease = 1 - (1 - u) * (1 - u); // fast out, slow settle
  const ang = r1 * Math.PI * 2 + (gentleWorld ? u * 1.2 : 0);
  const rad = 0.5 + ease * (3 + r2 * 7);
  const y = gentleWorld ? 0.8 + ease * (1.5 + r3 * 4) + Math.sin(age * 3 + r1 * 9) * 0.15 : Math.max(0.05, (1.5 + r3 * 2.5) * Math.sin(Math.PI * Math.min(1, u * 1.6)) * (1 - u * 0.5));
  const b = age >= BURST_SEC ? 0 : Math.min(1, u * 8) * (1 - u);
  return { x: a.heart.x + Math.sin(ang) * rad, z: a.heart.z + Math.cos(ang) * rad, y, b };
}

/** LAIR-ART-4: night as the lantern lights see it (render/lantern-lights-pure.ts uses the same window). */
export const lairNight = (tod: number): boolean => tod < 0.23 || tod > 0.77;

/** LAIR-ART-4: a calmed lair's soft night life — points around its heart (fireflies; frost motes at the Elk). */
export const IDLE_N = 24;

/** LAIR-ART-4: idle point `i` at time `t`: a slow wander around the heart with a firefly blink (closed form). */
export function lairIdleAt(a: LairArt, i: number, t: number): { x: number; z: number; y: number; b: number } {
  const r1 = hash(i, 21);
  const r2 = hash(i, 22);
  const r3 = hash(i, 23);
  const ang = r1 * Math.PI * 2 + Math.sin(t * 0.13 + r2 * 7) * 0.9;
  const rad = 2 + r2 * 6 + Math.sin(t * 0.21 + r3 * 5) * 1.2;
  const blink = Math.sin(t * (0.8 + r3 * 0.9) + r1 * 30);
  return {
    x: a.heart.x + Math.sin(ang) * rad,
    z: a.heart.z + Math.cos(ang) * rad,
    y: 0.5 + r3 * 2 + Math.sin(t * 0.5 + r1 * 11) * 0.35,
    b: blink > 0.3 ? (blink - 0.3) / 0.7 : 0,
  };
}

/** LAIR-ART-4: how far the peace flowers have grown (0..1) — rising through the 4 s burst, staggered per tuft by `delay` 0..1. */
export function flowerGrow(burstAge: number, delay: number): number {
  if (!Number.isFinite(burstAge) || burstAge >= BURST_SEC) return 1;
  const u = Math.max(0, burstAge / BURST_SEC);
  const k = Math.max(0, Math.min(1, (u * 1.6 - delay * 0.6) / 0.7));
  return k * k * (3 - 2 * k);
}
