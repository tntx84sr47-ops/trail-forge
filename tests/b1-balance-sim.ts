/* B1 K5 — the combat balance simulator (used by tests/b1-balance.test.ts and scripts/sim-combat.mjs).
   Headless fights of one boss (or one mob pack) against a cohort: 1–4 members at a level (stats from levelStats(),
   melee ×meleeLevelMul(level)), Family rules (= Classic: calm, never health) or Hardcore (health, knock-outs).
   Only the combat systems tick (tickMobs + tickBosses at 20 Hz, simTime advanced for melee cooldowns), so a fight is
   milliseconds. Members are "fair players": they keep 2.4 m from the target, dodge a telegraph they stand in with
   probability `dodge`, work the boss's stations when it has a puzzle, throw a net every 1.5 s (Family) or strike on
   every melee cooldown with an axe (Hardcore, 18 base). A knocked-out member walks back for 20 s with 30 % health.
   Deterministic: one seeded RNG for the dodge rolls. */
import { createGame, levelStats } from '../shared/index.ts';
import type { Game, GameEvent, GameState } from '../shared/types.ts';
import { BOSS_DEFS, MECHANICS, hurtBoss, spawnBoss, tickBosses, type BossState } from '../shared/combat/bosses.ts';
import { MOB_DEFS, hurtMob, inShapeAt, spawnMob, tickMobs, type MobState } from '../shared/combat/mobs.ts';
import { MELEE_COOLDOWN, meleeStrike } from '../shared/combat/strike.ts';
import { createRng } from '../shared/rng.ts';
import { tickCompanions } from '../shared/combat/companions.ts';
import type { TwistId } from '../shared/combat/rematch-twist.ts';

export type Mode = 'family' | 'hardcore';
export interface Cohort {
  level: number;
  members: number;
  mode: Mode;
  /** 0..1 chance to step out of a telegraph the member stands in. */
  dodge?: number;
  seed?: number;
  /** Simulated seconds before giving up. */
  cap?: number;
  /** Family: share of thrown nets that hit (a child aims worse). Default 0.6. */
  aim?: number;
  /** Hardcore: share of melee cooldowns actually used (moving, dodging, looking). Default 0.7. */
  tempo?: number;
  /** CQ2: called after every tick with the state and that tick's events (encounter matrix telemetry). */
  observe?: (state: GameState, events: readonly GameEvent[]) => void;
  /** CQ2: fight at night (timeOfDay 0.95) — night creatures dissolve in daylight. */
  night?: boolean;
  /** CQ2: play the largest pack of a mob instead of the smallest. */
  bigPack?: boolean;
  /** CQ3 (optional Jacqueline): the AI Jacqueline follows the first member and soothes (companions.ts tick). Default: not ticked
   *  (every K5 number is the no-Jacqueline baseline). */
  jacqueline?: boolean;
  /** CQ3-2: the first member holds a crafted axe of this grade (0..4); default: the starter axe (= common). */
  axeGrade?: number;
  /** K6: the members stand still at 2.4 m from the target and do nothing at all (no moving, no tool, no station). */
  still?: boolean;
  /** K6 single exploit: skip the boss's puzzle stations; only the main tool (net / axe). */
  noStations?: boolean;
  /** K19: a rematch twist on the boss (shared/combat/rematch-twist.ts); default none (a first meeting). */
  twist?: TwistId;
  /** K19: finishes before this meeting (rematch bar step, as the arena passes it); default 0. */
  wins?: number;
}
export interface FightResult {
  id: string;
  finished: boolean;
  seconds: number;
  /** Hardcore: health lost by the cohort (sum); Family: always 0. */
  hpLost: number;
  /** Hardcore knock-outs (each = a walk back from camp, i.e. a retry). */
  knockouts: number;
  /** Family: times a member sat down to rest (tiredness 100). */
  rests: number;
  /** Family: items lost (must be 0). */
  itemsLost: number;
}

const DT = 0.05;
const FIGHT_AT = 200;
export const NET_EVERY = 1.5;
export const AXE = 18;
/** A knocked-out member walks back from camp (and eats on the way): 30 s, back with 60 % health. */
export const WALK_BACK = 30;
export const BACK_HP = 0.6;
const IDS = ['p1', 'p2', 'p3', 'p4']; // K19: parties up to 4
/** Stations that only show progress (Captain Soot's net marks): nothing to stand on. */
const DISPLAY_ONLY = new Set(['net_mark']);

function setup(c: Cohort): { g: Game; ids: string[]; env: { events: GameEvent[]; heightAt: Game['heightAt'] } } {
  const g = createGame({ seed: c.seed ?? 5 });
  const st = g.state;
  st.familyMode = c.mode === 'family';
  st.parental.hardcoreUnlocked = !st.familyMode; // K7: Hardcore = Family off + unlock
  st.timeOfDay = c.night ? 0.95 : 0.5;
  for (let i = 1; i < c.members; i++) g.addPlayer(IDS[i]!, { profile: 'adult', char: 'hero' });
  const ids = [st.activeId, ...IDS.slice(1, c.members)];
  const L = levelStats(c.level);
  for (const id of ids) {
    const v = id === st.activeId ? st.vitals : st.slices[id]!.vitals;
    v.level = c.level;
    v.maxHp = v.hp = L.maxHp;
    v.maxStamina = v.stamina = L.maxStamina;
  }
  if (c.axeGrade !== undefined) {
    st.inventory = st.inventory.filter((r) => r.id !== 'axe' || r.uid === undefined);
    st.inventory.push({ id: 'axe', qty: 1, uid: 990001, g: c.axeGrade, dur: 1e6, eq: 1 } as never);
    const k = st.hotbar.indexOf('axe' as never);
    st.hotbarIndex = k >= 0 ? k : 0;
    if (k < 0) st.hotbar[0] = 'axe' as never;
  }
  return { g, ids, env: { events: [], heightAt: g.heightAt } };
}

const bodyOf = (g: Game, id: string) => (id === g.state.activeId ? { p: g.state.player, v: g.state.vitals } : { p: g.state.slices[id]!.player, v: g.state.slices[id]!.vitals });
const items = (g: Game) => g.state.inventory.reduce((s, r) => s + (r.qty ?? 1), 0);

interface Target {
  x: number;
  z: number;
  mode: string;
  aim?: { x: number; z: number; yaw: number };
}
interface MemberState {
  out: number; // seconds until back from a knock-out
  dodged: number; // telegraph serial already rolled
  away: boolean;
}

/** One member step around a target: dodge, come back, keep 2.4 m on its own side. */
function place(g: Game, id: string, k: number, n: number, t: Target, tele: { shape: string; radius: number; length: number; angle: number } | null, roll: () => number, ms: MemberState, serial: number, dodge: number) {
  const { p } = bodyOf(g, id);
  const a = (k / n) * Math.PI * 2 + 0.3;
  let x = t.x + Math.sin(a) * 2.4;
  let z = t.z + Math.cos(a) * 2.4;
  if (tele && t.aim) {
    if (ms.dodged !== serial) {
      ms.dodged = serial;
      ms.away = inShapeAt(t.aim, tele as never, p.position.x, p.position.z) && roll() < dodge;
    }
    if (ms.away) {
      const reach = Math.max(tele.radius, tele.length) + 1.5;
      x = t.aim.x + Math.sin(a) * reach;
      z = t.aim.z + Math.cos(a) * reach;
    }
  } else ms.away = false;
  p.position.x = x;
  p.position.z = z;
  p.position.y = g.heightAt(x, z);
  p.yaw = Math.atan2(t.x - x, t.z - z);
}

/** A boss fight from spawn to calmed / defeated (or `cap` seconds). */
export function simBoss(id: string, c: Cohort): FightResult {
  const { g, ids, env } = setup(c);
  const st = g.state;
  const p0 = st.player.position;
  const b = spawnBoss(st, id, p0.x + FIGHT_AT, p0.z, env, c.wins ?? 0, c.members)!; // far from camp; bar scaled for the party as at an arena
  if (!b) throw new Error(`no boss ${id}`);
  if (c.twist) b.tw = c.twist; // K19
  return run(id, g, ids, env, c, () => b, (k, roll) => bossAct(g, ids, k, b, env, c, roll));
}

/** A mob pack (pack minimum of the mob) from spawn to all calmed / defeated. */
export function simMob(id: string, c: Cohort): FightResult {
  const { g, ids, env } = setup(c);
  const st = g.state;
  const p0 = st.player.position;
  const def = MOB_DEFS[id]!;
  const n = Math.max(1, (c.bigPack ? def.pack?.[1] : def.pack?.[0]) ?? 1);
  const mobs: MobState[] = [];
  for (let i = 0; i < n; i++) {
    const m = spawnMob(st, id, p0.x + FIGHT_AT + i, p0.z + i * 0.7, env);
    if (m) mobs.push(m);
  }
  const live = () => mobs.find((m) => m.mode !== 'calmed' && m.mode !== 'dissolve' && st.combat!.mobs.includes(m)) ?? null;
  return run(id, g, ids, env, c, live, (k, roll) => mobAct(g, ids, k, live(), env, c, roll));
}

/** Hardcore swing: an axe (18) on the melee cooldown, used `tempo` of the time. */
function strike(st: Game['state'], id: string, p: Game['state']['player'], level: number, env: { events: GameEvent[]; heightAt: Game['heightAt'] }, c: Cohort, roll: () => number) {
  const timers = ((st as unknown as { __sw?: Record<string, number> }).__sw ??= {});
  if ((timers[id] ?? 0) > st.simTime) return;
  timers[id] = st.simTime + MELEE_COOLDOWN;
  if (roll() < (c.tempo ?? 0.7)) meleeStrike(st, id, p.position, p.yaw, AXE, level, env);
}

function bossAct(g: Game, ids: string[], k: number, b: BossState, env: { events: GameEvent[]; heightAt: Game['heightAt'] }, c: Cohort, roll: () => number) {
  const st = g.state;
  const id = ids[k]!;
  const { p, v } = bodyOf(g, id);
  // The boss's own puzzle first (lanterns, shells, mirrors, pools…): Family always, Hardcore for puzzle bosses
  // (no attacks: tools do nothing) and Soot in the Murk; then a net (Family) or the axe (Hardcore).
  const puzzleFirst = c.mode === 'family' || !BOSS_DEFS[b.id]!.attacks.length || b.id === 'boss_soot_murk';
  const todo = puzzleFirst && !c.noStations ? (MECHANICS[b.id]?.stations?.(b) ?? []).find((s) => !s.on && !DISPLAY_ONLY.has(s.kind)) : undefined;
  if (todo && (k === 0 || ids.length === 1)) {
    p.position.x = todo.x;
    p.position.z = todo.z;
    return 'station';
  }
  if (c.mode === 'hardcore') {
    strike(st, id, p, v.level, env, c, roll);
    return;
  }
  if (b.id === 'boss_white_elk') p.crouching = true;
  // K6: a fair child waits for the golem's core to vent (×2) instead of throwing at its rock hide (spam does not wait)
  if (b.id === 'boss_artel_golem' && !c.noStations && !((b.m?.vent as number | undefined) ?? 0)) return undefined;
  const tKey = `net_${id}`;
  const timers = ((st as unknown as { __net?: Record<string, number> }).__net ??= {});
  if ((timers[tKey] ?? 0) <= st.simTime && b.mode !== 'phase') {
    timers[tKey] = st.simTime + NET_EVERY;
    if (roll() < (c.aim ?? 0.6)) hurtBoss(st, b, 45, env, 'net');
  }
  return undefined;
}

function mobAct(g: Game, ids: string[], k: number, m: MobState | null, env: { events: GameEvent[]; heightAt: Game['heightAt'] }, c: Cohort, roll: () => number) {
  if (!m) return;
  const st = g.state;
  const id = ids[k]!;
  const { p, v } = bodyOf(g, id);
  if (c.mode === 'hardcore') {
    strike(st, id, p, v.level, env, c, roll);
    return;
  }
  const timers = ((st as unknown as { __net?: Record<string, number> }).__net ??= {});
  if ((timers[id] ?? 0) <= st.simTime) {
    timers[id] = st.simTime + NET_EVERY;
    if (roll() < (c.aim ?? 0.6)) hurtMob(st, m, 45, env, 'net');
  }
}

function run(
  name: string,
  g: Game,
  ids: string[],
  env: { events: GameEvent[]; heightAt: Game['heightAt'] },
  c: Cohort,
  target: () => (Target & { uid?: string }) | null,
  act: (k: number, roll: () => number) => string | void,
): FightResult {
  const st = g.state;
  const cap = c.cap ?? 900;
  const rng = createRng((c.seed ?? 5) * 7919 + c.level * 31 + c.members);
  const roll = () => rng.next();
  const ms: MemberState[] = ids.map(() => ({ out: 0, dodged: -1, away: false }));
  const hp = ids.map((id) => bodyOf(g, id).v.hp);
  const items0 = items(g);
  const res = { hpLost: 0, knockouts: 0, rests: 0 };
  let serial = 0;
  let lastMode = '';
  let t = 0;
  let done = false;
  for (; t < cap; t += DT) {
    const tg = target();
    const finished = !tg || tg.mode === 'calmed' || tg.mode === 'defeated' || tg.mode === 'dissolve';
    if (finished) {
      done = true;
      break;
    }
    if (tg.mode === 'telegraph' && lastMode !== 'telegraph') serial++;
    lastMode = tg.mode;
    const tid = (tg as unknown as { id: string }).id;
    const curId = (tg as unknown as { cur?: string | null }).cur;
    const atk = BOSS_DEFS[tid] ? BOSS_DEFS[tid]!.attacks.find((a) => a.id === curId) : MOB_DEFS[tid]?.attack;
    const tele = (tg.mode === 'telegraph' || tg.mode === 'attack') && atk ? atk : null;
    ids.forEach((id, k) => {
      if (ms[k]!.out > 0) {
        ms[k]!.out -= DT;
        const { p, v } = bodyOf(g, id);
        p.position.x = st.camp.x;
        p.position.z = st.camp.z + 4 + k;
        if (ms[k]!.out <= 0) hp[k] = v.hp = Math.max(v.hp, v.maxHp * BACK_HP);
        return;
      }
      if (c.still) {
        // K6: placed once beside the target, then never moves or acts
        if (t === 0) place(g, id, k, ids.length, tg, null, roll, ms[k]!, serial, 0);
        return;
      }
      const station = act(k, roll);
      if (station !== 'station') place(g, id, k, ids.length, tg, tele, roll, ms[k]!, serial, c.dodge ?? 0.5);
    });
    st.simTime += DT;
    tickMobs(st, DT, env);
    tickBosses(st, DT, env);
    if (c.jacqueline) {
      // CQ3: she follows the first member at 3 m, on the far side from the target
      const j = st.companions.jacqueline;
      const p0 = bodyOf(g, ids[0]!).p.position;
      const d = Math.hypot(p0.x - tg.x, p0.z - tg.z) || 1;
      j.mode = 'follow';
      j.x = p0.x + ((p0.x - tg.x) / d) * 3;
      j.z = p0.z + ((p0.z - tg.z) / d) * 3;
      tickCompanions(st, DT, env);
    }
    const kos = new Set<string>();
    for (const e of env.events) {
      if ((e.type === 'boss' || e.type === 'mob') && (e as { name: string }).name === 'rest') res.rests++;
      if (e.type === 'toast' && e.key === 'toast.knocked_out') kos.add((e as { pid?: string }).pid ?? '');
    }
    c.observe?.(st, env.events);
    env.events.length = 0;
    // Hardcore: health lost and knock-outs (strikePlayer carries a knocked-out member to camp at 30 %).
    ids.forEach((id, k) => {
      const { v } = bodyOf(g, id);
      if (kos.has(id)) {
        res.knockouts++;
        res.hpLost += hp[k]!; // the rest of the bar went in the blow that knocked out
        ms[k]!.out = WALK_BACK;
      } else if (v.hp < hp[k]!) res.hpLost += hp[k]! - v.hp;
      hp[k] = v.hp;
    });
  }
  return { id: name, finished: done, seconds: Math.round(t * 10) / 10, hpLost: Math.round(res.hpLost), knockouts: res.knockouts, rests: res.rests, itemsLost: Math.max(0, items0 - items(g)) };
}

export const SPAWNABLE_BOSSES = Object.keys(BOSS_DEFS).filter((id) => BOSS_DEFS[id]!.driver !== 'story');
export const SIM_MOBS = Object.keys(MOB_DEFS);
export const LEVELS = [1, 5, 15, 50, 150];
