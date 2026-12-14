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
  return { id: l.id, heart, props, flowers };
}
