/**
 * B1 K6 — live capture of animals (the game's theme): clear states, soft failure, odds from skill and gear.
 *
 *   wild ──hit──▶ alert ──hits fill the calm bar──▶ calm (sleepy, stays put CALM_SEC) ──roll──▶ captured
 *                  ▲  calm fades 0.08/s while alert       │ miss: "almost!" — stays calm, next try +15 %
 *                  └──────── calm time runs out (keeps 60 % of the bar) ◀┘
 *
 * - A dart or a net (Family capture tools; Hardcore uses the same, capture is never lethal) adds calm by body size;
 *   the hit that fills the bar already rolls the capture ("a quick catch" for small animals).
 * - Odds = base(size) × gear (net 1, dart 0.8) × skill (from levelStats via meleeLevelMul, +5 % per ×1, max +50 %)
 *   × Luna (+10 % when the pet is helping within 10 m: data/pets.json skill `help_capture`) + 15 % per failed try.
 *   Family never drops below 50 %. Failure never loses the animal outright and never costs anything.
 * - Every calming hit is a small "careful shot" score (+2); the capture itself keeps the old score/album/reward path
 *   in create-game (unchanged), and the animal joins `combat.pen` — the hand-off list for the Pets training.
 * Deterministic: the roll uses the combat RNG; timers run on dt.
 */
import type { AnimalState, GameEvent, GameState } from '../types.ts';
import { createRng } from '../rng.ts';
import { ensureCombat } from './mobs.ts';
import { meleeLevelMul } from './strike.ts';
import animalsJson from '../../data/animals.json';
import { gentle } from './rules.ts';

export type CaptureStage = 'alert' | 'calm';
export interface CaptureRec {
  stage: CaptureStage;
  /** 0..1 calm bar. */
  calm: number;
  /** Seconds left in the calm (sleepy) stage. */
  t: number;
  /** Failed rolls on this animal (pity). */
  tries: number;
  /** Where it fell asleep (held there while calm). */
  x?: number;
  z?: number;
}
export type CaptureResult = 'alert' | 'calm' | 'almost' | 'capture';
export type Size = 'small' | 'medium' | 'large' | 'croc';

export const CALM_SEC = 8;
export const CALM_FADE = 0.08;
export const KEEP_ON_WAKE = 0.6;
export const PITY = 0.15;
export const FAMILY_FLOOR = 0.5;
export const CAREFUL_SHOT = 2;
export const PEN_MAX = 24;

const A = animalsJson as unknown as { crocKinds: string[]; birdKinds: string[]; waterKinds: string[] };
const MEDIUM = new Set(['deer', 'boar', 'bobcat', 'iguana', 'peacock', 'otter', 'pelican', 'crane', 'heron']);
const LARGE = new Set(['elk', 'wolf', 'tarpon', 'snook']);
export function sizeOf(kind: string): Size {
  if (A.crocKinds.includes(kind)) return 'croc';
  if (LARGE.has(kind)) return 'large';
  if (MEDIUM.has(kind)) return 'medium';
  return 'small';
}
/** Calm added by one dart hit (a net adds 80 % of it: it holds more than it soothes). */
export const CALM_PER_HIT: Record<Size, number> = { small: 1, medium: 0.55, large: 0.4, croc: 0.3 };
export const BASE_ODDS: Record<Size, number> = { small: 0.7, medium: 0.55, large: 0.45, croc: 0.35 };
export const GEAR: Record<'dart' | 'net', number> = { dart: 0.8, net: 1 };

export interface OddsInput {
  kind: string;
  gear: 'dart' | 'net';
  level: number;
  family: boolean;
  tries?: number;
  luna?: boolean;
}
/** Capture chance of one roll on a calm animal (0..1). */
export function captureOdds(o: OddsInput): number {
  const skill = Math.min(1.5, 1 + 0.05 * (meleeLevelMul(o.level) - 1) * 4);
  let p = BASE_ODDS[sizeOf(o.kind)] * GEAR[o.gear] * skill * (o.luna ? 1.1 : 1) + PITY * (o.tries ?? 0);
  if (o.family) p = Math.max(FAMILY_FLOOR, p);
  return Math.max(0, Math.min(1, p));
}

type CState = ReturnType<typeof ensureCombat> & { capture?: Record<string, CaptureRec>; pen?: { kind: string; n: number }[] };
export function captureRecords(state: GameState): Record<string, CaptureRec> {
  return ((ensureCombat(state) as CState).capture ??= {});
}
export function pen(state: GameState): { kind: string; n: number }[] {
  return ((ensureCombat(state) as CState).pen ??= []);
}

function lunaHelping(state: GameState, a: AnimalState): boolean {
  const p = state.pet;
  return !!p && (p.task === 'help' || p.task === 'follow') && p.id === 'luna' && Math.hypot(p.x - a.x, p.z - a.z) <= 10;
}

function roll(state: GameState): number {
  const c = ensureCombat(state);
  const r = createRng(0);
  r.setState(c.rng);
  const v = r.next();
  c.rng = r.getState();
  return v;
}

const mark = (events: GameEvent[], a: AnimalState, name: string) => events.push({ type: 'fx', name: `capture:${name}`, x: a.x, y: a.y + 1.4, z: a.z });

/** A dart / net reached animal `a`. Returns 'capture' only when the create-game capture path should run. */
export function captureHit(state: GameState, a: AnimalState, gear: 'dart' | 'net', env: { events: GameEvent[] }): CaptureResult {
  const recs = captureRecords(state);
  const r = (recs[a.id] ??= { stage: 'alert', calm: 0, t: 0, tries: 0 });
  const size = sizeOf(a.kind);
  let justCalm = false;
  if (r.stage === 'alert') {
    r.calm = Math.min(1, r.calm + CALM_PER_HIT[size] * (gear === 'net' ? 0.8 : 1));
    a.fear = Math.max(a.fear, 2);
    if (r.calm < 1) {
      state.captureScore += CAREFUL_SHOT;
      mark(env.events, a, 'alert');
      return 'alert';
    }
    r.stage = 'calm';
    r.t = CALM_SEC;
    r.x = a.x;
    r.z = a.z;
    justCalm = true;
  }
  const p = captureOdds({ kind: a.kind, gear, level: state.vitals.level, family: gentle(state), tries: r.tries, luna: lunaHelping(state, a) });
  if (roll(state) < p) {
    delete recs[a.id];
    const list = pen(state);
    const e = list.find((x) => x.kind === a.kind);
    if (e) e.n++;
    else if (list.length < PEN_MAX) list.push({ kind: a.kind, n: 1 });
    return 'capture';
  }
  state.captureScore += CAREFUL_SHOT;
  if (justCalm) {
    // fell asleep on this hit but the quick catch missed: no pity yet, a second throw rolls again
    mark(env.events, a, 'calm');
    return 'calm';
  }
  r.tries++;
  r.t = Math.max(r.t, CALM_SEC * 0.5); // a near miss keeps it sleepy a little longer
  mark(env.events, a, 'almost');
  return 'almost';
}

/** Once per tick: calm animals stay put and sleepy; alert ones slowly forget; calm time runs out softly. */
export function tickCapture(state: GameState, dt: number, env: { events: GameEvent[] }): void {
  const recs = (state.combat as CState | undefined)?.capture;
  if (!recs) return;
  for (const id of Object.keys(recs)) {
    const r = recs[id]!;
    const a = state.animals.find((x) => x.id === id);
    if (!a || a.dead) {
      delete recs[id];
      continue;
    }
    if (r.stage === 'calm') {
      r.t -= dt;
      a.x = r.x ?? a.x;
      a.z = r.z ?? a.z;
      a.fear = 0;
      a.anim = 'idle';
      if (r.t <= 0) {
        r.stage = 'alert';
        r.calm = KEEP_ON_WAKE;
        mark(env.events, a, 'wake');
      }
    } else {
      r.calm -= CALM_FADE * dt;
      if (r.calm <= 0) delete recs[id];
    }
  }
}
