/**
 * B1 stage 2 — the 15 bosses on top of the stage-1 core (mobs.ts). Deterministic, server-authoritative.
 *
 * A boss has a bar (Family: calm points, Hardcore: health) and three phases (bar fraction 0.66 / 0.33). Each phase
 * unlocks one more attack (data/bosses.json, from the art manifest). Attacks use the same telegraph rule as mobs:
 * the shape is shown first (Family ≥ 1.2 s, Hardcore ≥ 0.6 s), a circle lands where the target stood, cone/strip
 * start at the boss. Family hits add tiredness, never health. Net/lasso stagger the boss (damage ×2 for 2.5 s).
 * A phase change gives everybody 2 s of quiet. Puzzle bosses have no attacks and only calm.
 * Finishing a boss emits `{type:'boss', name:'calmed'|'defeated'}`; Q1 turns that into the `boss:<id>` signal.
 */
import type { GameEvent, GameState } from '../types.ts';
import bossesJson from '../../data/bosses.json';
import {
  FAMILY_MIN_TELE,
  HARDCORE_MIN_TELE,
  ensureCombat,
  inShapeAt,
  playersOf,
  strikePlayer,
  type CombatEnv,
  type MobAttack,
} from './mobs.ts';
import type { BossMechanic, HitHow, MechCtx } from './boss-kit.ts';
import { artelGolem } from './boss-artel-golem.ts';
import { breakwood } from './boss-breakwood.ts';
import { captainSoot } from './boss-captain-soot.ts';
import { darkDeer } from './boss-dark-deer.ts';
import { hermitCrab } from './boss-hermit-crab.ts';
import { il } from './boss-il.ts';
import { lostLightsTurtle } from './boss-lost-lights-turtle.ts';
import { mirrorKeeper } from './boss-mirror-keeper.ts';
import { murkGuardian } from './boss-murk-guardian.ts';
import { pythonKing } from './boss-python-king.ts';
import { sootMurk } from './boss-soot-murk.ts';
import { squall } from './boss-squall.ts';
import { thornQueen } from './boss-thorn-queen.ts';
import { tinnik } from './boss-tinnik.ts';
import { whiteElk } from './boss-white-elk.ts';
import { gentle } from './rules.ts';
import { targetable } from './companions.ts';
import { phaseMul, recoverMul, staggerMul, teleMul, walkMul } from './rematch-twist.ts';

export interface BossAttack extends MobAttack {
  fromPhase: number;
}
export interface BossDef {
  id: string;
  driver: 'combat' | 'story' | 'puzzle';
  quest: string | null;
  /** K10: why the boss has no `boss:<id>` quest step (open-world or story-driven). */
  optional?: string;
  height: number;
  calm: number;
  hp: number;
  walk: number;
  sight: number;
  arena: number;
  phases: [number, number];
  staggerSec: number;
  staggerMul: number;
  phaseSec: number;
  attacks: BossAttack[];
  notes: string;
}
export type BossMode = 'idle' | 'approach' | 'telegraph' | 'attack' | 'recover' | 'stagger' | 'phase' | 'calmed' | 'defeated';
export interface BossState {
  uid: string;
  id: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  mode: BossMode;
  t: number;
  bar: number;
  barMax: number;
  phase: 1 | 2 | 3;
  /** Index into this phase's attack list of the next attack. */
  next: number;
  cur: string | null;
  home: { x: number; z: number };
  aim?: { x: number; z: number; yaw: number };
  /** Bar points that came from stagger bonus are not tracked; this is only for the HUD. */
  hits: number;
  /** Net catches (Captain Soot: three nets finish him). */
  nets?: number;
  /** Rematch tier (0 = first meeting). */
  tier?: number;
  /** K16: party size the bar is scaled for (members inside at the spawn, raised by late arrivals in the grace window). */
  pt?: number;
  /** CQ4-7 rematch twist (rematch-twist.ts); none on the first meeting. */
  tw?: 'swift' | 'restless' | 'stubborn';
  /** CQ3-4 hammer poise: blows in a row, the time of the last one, and when poise may build again (sim seconds). */
  poise?: { n: number; at: number; cd: number };
  /** Per-boss mechanic memory (boss-<id>.ts), plain JSON. */
  m?: Record<string, number | number[]>;
}

export const BOSS_DEFS: Record<string, BossDef> = Object.fromEntries((bossesJson as unknown as { bosses: BossDef[] }).bosses.map((b) => [b.id, b]));
export const BOSS_IDS = Object.keys(BOSS_DEFS);
export const MAX_BOSSES = 2;

/** Per-boss mechanics: one file shared/combat/boss-<id>.ts each, one line here. */
export const MECHANICS: Record<string, BossMechanic> = {
  boss_il: il,
  boss_tinnik: tinnik,
  boss_breakwood: breakwood,
  boss_thorn_queen: thornQueen,
  boss_murk_guardian: murkGuardian,
  boss_artel_golem: artelGolem,
  boss_python_king: pythonKing,
  boss_hermit_crab: hermitCrab,
  boss_captain_soot: captainSoot,
  boss_soot_murk: sootMurk,
  boss_dark_deer: darkDeer,
  boss_squall: squall,
  boss_white_elk: whiteElk,
  boss_mirror_keeper: mirrorKeeper,
  boss_lost_lights_turtle: lostLightsTurtle,
};

function ctxOf(state: GameState, b: BossState, env: CombatEnv, live: MechCtx['live']): MechCtx {
  return {
    state,
    b,
    def: BOSS_DEFS[b.id]!,
    env,
    live,
    family: gentle(state),
    hurt: (amount, how) => hurtBoss(state, b, amount, env, how),
    ev: (name, extra) => ev(b, name, extra as Partial<Extract<GameEvent, { type: 'boss' }>>),
  };
}

/** Seconds a calmed / defeated boss stays in the world (the client plays its finish sequence in this time). */
export const BOSS_FINISH_SEC = 12;

export const bossesOf = (state: GameState): BossState[] => (ensureCombat(state).bosses ??= []);

const phaseOf = (frac: number, def: BossDef): 1 | 2 | 3 => (frac <= def.phases[1] ? 3 : frac <= def.phases[0] ? 2 : 1);

function setMode(b: BossState, mode: BossMode): void {
  if (b.mode !== mode) {
    b.mode = mode;
    b.t = 0;
  }
}

const ev = (b: BossState, name: string, extra: Partial<Extract<GameEvent, { type: 'boss' }>> = {}): GameEvent => ({
  type: 'boss',
  name,
  uid: b.uid,
  boss: b.id,
  x: b.x,
  z: b.z,
  yaw: b.yaw,
  phase: b.phase,
  ...extra,
});

/** Rematch: each earlier win makes the next meeting 15 % longer (max +45 %); telegraph floors never change. */
export const REMATCH_STEP = 0.15;
export const REMATCH_MAX_TIER = 3;
/** K5: party scaling — each extra member in the arena when the boss arrives adds 50 % to its bar (docs/B1-BALANCE.md). */
export const BOSS_PARTY_STEP = 0.5;
export const partyBarMul = (members: number): number => 1 + BOSS_PARTY_STEP * (Math.max(1, Math.floor(members)) - 1);
/** K16: members who walk into the arena within this many seconds of the boss's arrival still count for its bar. */
export const PARTY_GRACE_SEC = 5;
/**
 * K16: re-scale a bar for a bigger party (late arrivals in the grace window). Only ever up: the damage already done stays
 * done (the bar grows by the same points as its max), a smaller party changes nothing. Pure: returns the new bar.
 */
export function partyRescale(bar: number, barMax: number, partyThen: number, partyNow: number): { bar: number; barMax: number; party: number } {
  const then = Math.max(1, Math.floor(partyThen));
  const now = Math.max(1, Math.floor(partyNow));
  if (now <= then) return { bar, barMax, party: then };
  const max = Math.round((barMax / partyBarMul(then)) * partyBarMul(now));
  return { bar: bar + (max - barMax), barMax: max, party: now };
}

/** Brings a boss into the world (an arena trigger, a quest site or a test). One of each id at a time. */
export function spawnBoss(state: GameState, id: string, x: number, z: number, env: CombatEnv, tier = 0, party = 1): BossState | null {
  const def = BOSS_DEFS[id];
  const list = bossesOf(state);
  if (!def || def.driver === 'story' || list.length >= MAX_BOSSES || list.some((b) => b.id === id && b.mode !== 'calmed' && b.mode !== 'defeated')) return null;
  const c = ensureCombat(state);
  const t = Math.max(0, Math.min(REMATCH_MAX_TIER, Math.floor(tier)));
  const bar = Math.round((gentle(state) ? def.calm : Math.max(def.hp, def.calm)) * (1 + REMATCH_STEP * t) * (def.attacks.length ? partyBarMul(party) : 1)); // puzzle bosses: the puzzle is the bar
  const b: BossState = {
    uid: `b${++c.seq}`,
    id,
    x,
    y: env.heightAt(x, z),
    z,
    yaw: 0,
    mode: 'idle',
    t: 0,
    bar,
    barMax: bar,
    phase: 1,
    next: 0,
    cur: null,
    home: { x, z },
    hits: 0,
  };
  if (t) b.tier = t;
  if (def.attacks.length) b.pt = Math.max(1, Math.floor(party)); // K16
  list.push(b);
  MECHANICS[id]?.init?.(ctxOf(state, b, env, []));
  env.events.push(ev(b, 'spawn', t ? { how: 'rematch' } : {}));
  return b;
}

const attacksFor = (def: BossDef, phase: number): BossAttack[] => def.attacks.filter((a) => a.fromPhase <= phase);
/** CQ4-7: a swift rematch shortens wind-ups, never below the floors (Family ≥ 1.2 s, Hardcore ≥ 0.6 s). */
const teleFor = (state: GameState, a: BossAttack, b?: Pick<BossState, 'tw'>): number =>
  gentle(state) ? Math.max(FAMILY_MIN_TELE, a.tele * (b ? teleMul(b) : 1)) : Math.max(HARDCORE_MIN_TELE, a.teleHC * (b ? teleMul(b) : 1));

/** CQ3-4: knock a fighting boss into its stagger (hammer poise break, strike.ts). False if it cannot stagger now. */
export function breakBoss(b: BossState, env: CombatEnv): boolean {
  const def = BOSS_DEFS[b.id];
  if (!def?.attacks.length || b.mode === 'stagger' || b.mode === 'phase' || b.mode === 'calmed' || b.mode === 'defeated') return false;
  setMode(b, 'stagger');
  env.events.push(ev(b, 'stagger', { how: 'break' }));
  return true;
}

/** Calm (Family) or damage (Hardcore). Returns true when it finished the boss. */
export function hurtBoss(state: GameState, b: BossState, amount: number, env: CombatEnv, how: HitHow): boolean {
  if (b.mode === 'calmed' || b.mode === 'defeated' || b.mode === 'phase') return false;
  const def = BOSS_DEFS[b.id]!;
  const mul = b.mode === 'stagger' ? def.staggerMul : 1;
  const mech = MECHANICS[b.id];
  if (mech?.hurt) amount = Math.max(0, mech.hurt(ctxOf(state, b, env, []), how, amount));
  if (amount <= 0) {
    env.events.push(ev(b, 'shrug', { how }));
    return false;
  }
  b.bar = Math.max(0, b.bar - amount * mul);
  b.hits++;
  env.events.push(ev(b, 'hit', { how }));
  if (b.bar <= 0) {
    const name = gentle(state) ? 'calmed' : mech?.finish?.(ctxOf(state, b, env, [])) ?? 'defeated';
    setMode(b, name);
    env.events.push(ev(b, name));
    return true;
  }
  const np = phaseOf(b.bar / b.barMax, def);
  if (np > b.phase) {
    b.phase = np;
    b.next = 0;
    setMode(b, 'phase');
    env.events.push(ev(b, 'phase', { phase: np }));
  } else if ((how === 'net' || how === 'lasso') && def.attacks.length) {
    setMode(b, 'stagger');
    env.events.push(ev(b, 'stagger'));
  }
  return false;
}

/** Base calm (Family) / damage (Hardcore) per hit. melee/bow/crossbow: Hardcore only (see strike.ts). */
export const HIT_AMOUNT: Partial<Record<HitHow, number>> = { net: 45, dart: 30, lasso: 25, sling: 20, melee: 28, bow: 32, crossbow: 44 };

export function hitBossAt(
  state: GameState,
  x: number,
  y: number,
  z: number,
  how: HitHow,
  env: CombatEnv,
  radius = 1.6,
  amount?: number,
): BossState | null {
  const list = state.combat?.bosses;
  if (!list) return null;
  for (const b of list) {
    if (b.mode === 'calmed' || b.mode === 'defeated') continue;
    const def = BOSS_DEFS[b.id]!;
    if (Math.hypot(b.x - x, b.z - z) < radius + def.height * 0.45 && Math.abs(b.y + def.height * 0.5 - y) < def.height * 0.7 + 1.2) {
      hurtBoss(state, b, amount ?? HIT_AMOUNT[how] ?? 20, env, how);
      return b;
    }
  }
  return null;
}

export function tickBosses(state: GameState, dt: number, env: CombatEnv): void {
  const list = state.combat?.bosses;
  if (!list || !list.length) return;
  const players = playersOf(state);
  const c = ensureCombat(state);
  for (let i = list.length - 1; i >= 0; i--) {
    const b = list[i]!;
    const def = BOSS_DEFS[b.id]!;
    b.t += dt;
    if (b.mode === 'calmed' || b.mode === 'defeated') {
      if (b.t > BOSS_FINISH_SEC) list.splice(i, 1);
      continue;
    }
    // Nobody resting counts as present; resting players are ignored (Family).
    const live = players.filter((p) => !(c.rest[p.id]! > 0));
    let near: (typeof players)[number] | null = null;
    let nd = Infinity;
    let tgt: (typeof players)[number] | null = null; // K9: who the boss goes for (never a child in Family / Classic)
    let td = Infinity;
    for (const p of live) {
      const d = Math.hypot(p.pos.x - b.x, p.pos.z - b.z);
      if (d < nd) {
        nd = d;
        near = p;
      }
      if (d < td && targetable(state, p.id)) {
        td = d;
        tgt = p;
      }
    }
    const inArena = near && Math.hypot(near.pos.x - b.home.x, near.pos.z - b.home.z) <= def.arena;
    const mech = MECHANICS[b.id];
    const ctx = mech ? ctxOf(state, b, env, live.filter((p) => Math.hypot(p.pos.x - b.home.x, p.pos.z - b.home.z) <= def.arena)) : null;
    if (mech?.tick && ctx && inArena && mech.tick(ctx, dt) === 'hold') continue;
    if ((b.mode as BossMode) === 'calmed' || (b.mode as BossMode) === 'defeated') continue;
    if (!near || !inArena) {
      // Quiet: drift home, never lose the fight's progress (a Family boss is not reset by walking away).
      if (Math.hypot(b.x - b.home.x, b.z - b.home.z) > 1) step(b, b.home.x, b.home.z, def.walk * 0.5, dt, env);
      if (b.mode !== 'stagger' && b.mode !== 'phase') setMode(b, 'idle');
      continue;
    }
    if (b.mode === 'phase') {
      if (b.t >= def.phaseSec * phaseMul(b)) setMode(b, 'approach');
      continue;
    }
    if (b.mode === 'stagger') {
      if (b.t >= def.staggerSec * staggerMul(b)) setMode(b, 'approach');
      continue;
    }
    if (!def.attacks.length) {
      // Puzzle boss: wanders slowly towards the nearest player and never hurts.
      if (nd > 6) step(b, near.pos.x, near.pos.z, def.walk, dt, env);
      continue;
    }
    const list2 = attacksFor(def, b.phase);
    const cur = b.cur ? def.attacks.find((a) => a.id === b.cur) : undefined;
    if ((b.mode === 'idle' || b.mode === 'approach') && !tgt) {
      // K9: only a child is here (Family / Classic): the boss stays put and waits to be calmed
      if (b.mode === 'approach') setMode(b, 'idle');
    } else if (b.mode === 'idle' || b.mode === 'approach') {
      if (b.mode === 'idle') setMode(b, 'approach');
      const near = tgt!;
      const nd = td;
      const a = list2[b.next % list2.length]!;
      if (nd > a.range * 0.9) step(b, near.pos.x, near.pos.z, def.walk * (b.phase === 3 ? 1.25 : 1) * walkMul(b) * (mech?.speed && ctx ? mech.speed(ctx) : 1), dt, env);
      else {
        b.cur = a.id;
        b.aim = a.shape === 'circle' ? { x: near.pos.x, z: near.pos.z, yaw: b.yaw } : { x: b.x, z: b.z, yaw: Math.atan2(near.pos.x - b.x, near.pos.z - b.z) };
        b.yaw = Math.atan2(near.pos.x - b.x, near.pos.z - b.z);
        setMode(b, 'telegraph');
        env.events.push(ev(b, 'telegraph', { shape: a.shape, radius: a.radius, length: a.length, angle: a.angle, dur: teleFor(state, a, b), x: b.aim.x, z: b.aim.z, yaw: b.aim.yaw, attack: a.id }));
      }
    } else if (b.mode === 'telegraph' && cur) {
      if (b.t >= teleFor(state, cur, b)) {
        setMode(b, 'attack');
        env.events.push(ev(b, 'attack', { attack: cur.id }));
        const k = mech?.strike && ctx ? Math.max(0, mech.strike(ctx, cur)) : 1;
        for (const p of live) if (inShapeAt(b.aim ?? b, cur, p.pos.x, p.pos.z)) strikePlayer(state, p, cur.fatigue * k, cur.dmg * k, env, (name, extra) => ev(b, name, { x: p.pos.x, z: p.pos.z, ...extra }));
      }
    } else if (b.mode === 'attack' && cur) {
      if (b.t >= 0.3) {
        if (mech?.afterAttack && ctx && mech.afterAttack(ctx, cur) === 'stagger') {
          setMode(b, 'stagger');
          env.events.push(ev(b, 'stagger'));
        } else setMode(b, 'recover');
      }
    } else if (b.mode === 'recover' && cur) {
      if (b.t >= cur.recover * recoverMul(b)) {
        b.next++;
        b.cur = null;
        b.aim = undefined;
        setMode(b, 'approach');
      }
    } else if (!cur) setMode(b, 'approach');
  }
}

function step(b: BossState, tx: number, tz: number, speed: number, dt: number, env: CombatEnv): void {
  const dx = tx - b.x;
  const dz = tz - b.z;
  const d = Math.hypot(dx, dz) || 1;
  b.yaw = Math.atan2(dx, dz);
  const s = Math.min(speed * dt, Math.max(0, d - 1));
  b.x += (dx / d) * s;
  b.z += (dz / d) * s;
  b.y = env.heightAt(b.x, b.z);
}
