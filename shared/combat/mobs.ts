/**
 * B1 stage 1 — combat core (deterministic, no DOM; runs on the server and in single player).
 *
 * - Light: campfires, furnaces, the camp, lit story lanterns, villages and every player's hand lantern at night.
 *   `lightAt(x, z)` is 0..1. The Murk dissolves in light; other mobs flee from it (Rust Crew does not care).
 * - Perception: sight cone (120°) + hearing (running is loud, crouching is quiet) + light (a lit player is seen further).
 * - One state machine per mob, driven by data/mobs.json: idle → notice → approach → telegraph → attack → recover,
 *   plus flee / stagger / calmed / dissolve / sleep. The telegraph lasts at least 1.2 s in Family, 0.6 s in Hardcore.
 * - Family: mobs have a "calm" bar instead of health, players lose stamina (never health); a player with no stamina
 *   sits down to rest for 10 s and every mob ignores them. Hardcore: health damage, mob hp.
 * - Night spawns of mistlings away from light, near players, with caps (iPhone budget).
 * - Hits: net / sleep dart / lasso calm a mob in Family and hurt it in Hardcore (sling too).
 *
 * B1 stage 2+ (Claude-B): pack tactics, bosses, raids, stealing, network interest management — build on this file.
 */
import mobsJson from '../../data/mobs.json';
import { createRng } from '../rng.ts';
import { HIT_AMOUNT, hitBossAt, type BossState } from './bosses.ts';
import type { HitHow } from './boss-kit.ts';
import { RAM_STAGGER, TACTICS, tickPatches, type TacCtx } from './tactics.ts';
import { tickZones } from './spawner.ts';
import { tickNests } from './nests.ts';
import type { GameState, GameEvent, Vec3 } from '../types.ts';
import { knockOut, shielded } from './hardcore.ts';
import { isChildMember, targetable } from './companions.ts';
import { CHILD_R, PERSON_R, PET_R, separateMobs } from './separation.ts';
import { trackMotion } from './aim-lead.ts';
import { prowlStep } from './prowl.ts';
import { alertPack, homeStep, overLeash, packLoss, regrouping, scarePrey, tagPack } from './ecology.ts';
import { gentle } from './rules.ts';
import rangedJson from '../../data/ranged.json';
import { brainStep, BT_DEFAULT } from './mob-brain.ts';
import { wildSpawnId } from './grounded.ts';
import { startTele, teleOf } from './first-fight-tele.ts'; // S-2b06733

export type MobKind = 'murk' | 'touched' | 'cave' | 'crew';
export type TelegraphShape = 'circle' | 'cone' | 'strip';
export interface MobAttack {
  id: string;
  shape: TelegraphShape;
  radius: number;
  length: number;
  angle: number;
  range: number;
  fatigue: number;
  dmg: number;
  tele: number;
  teleHC: number;
  recover: number;
}
export interface MobDef {
  id: string;
  kind: MobKind;
  calm: number;
  hp: number;
  walk: number;
  run: number;
  sight: number;
  hear: number;
  lightFear: number;
  attack: MobAttack;
  pack: [number, number];
  spawn?: string;
  /** B1 2b C2 tactic (shared/combat/tactics.ts). */
  role?: string;
  /** C-B1c: takes turns at the target (behaviour-tree mobs only, mob-brain.ts). */
  turns?: boolean;
  /** K3: share of a net's calm that holds (a cloud of insects slips through the mesh: 0.25). Default 1. */
  netHold?: number;
}
export type MobMode =
  | 'idle'
  | 'notice'
  | 'approach'
  | 'telegraph'
  | 'attack'
  | 'recover'
  | 'flee'
  | 'stagger'
  | 'calmed'
  | 'dissolve'
  | 'sleep';

export interface MobState {
  uid: string;
  id: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  mode: MobMode;
  /** Seconds spent in the current mode. */
  t: number;
  /** Family: calm bar left (0 = calmed). Hardcore: health left. */
  bar: number;
  barMax: number;
  target: string | null;
  home: { x: number; z: number };
  /** Telegraph aim fixed when the wind-up starts (where the hit lands). */
  aim?: { x: number; z: number; yaw: number };
  /** Tactic memory (tactics.ts): loot, led horse, dash, orbit… plain JSON. */
  k?: Record<string, number | string>;
  /** Spawned by a zone (spawner.ts); despawns when nobody is near. */
  zone?: string;
  /** C-B1e: waiting for its turn at the target this tick (tree WaitTurn); the client draws a pacing, cautious stance. */
  wt?: 1;
  /** S-2b06733 (first-fight-tele.ts): this wind-up's length when it is longer than the rule (a person's first fight). */
  tl?: number;
}

export interface CombatState {
  mobs: MobState[];
  /** Players resting after running out of stamina (Family): pid -> seconds left. */
  rest: Record<string, number>;
  /** Family tiredness 0..100 per player: hits add, it fades 2/s; at 100 the player sits down to rest. */
  tired?: Record<string, number>;
  rng: number;
  seq: number;
  spawnT: number;
  /** B1 stage 2: active bosses (shared/combat/bosses.ts). */
  bosses?: import('./bosses.ts').BossState[];
  /** C-B1: mob ids whose main step runs on the behaviour tree (mob-brain.ts) instead of the switch (unset = BT_DEFAULT). */
  bt?: string[];
  /** SQ2 (squire.ts): hand-overs per child in the current boss fight (cleared when the fight ends; the finish card shows it). */
  sqHelp?: Record<string, number>;
  /** SQ3: the boss uid sqHelp belongs to (a new fight starts the count again). */
  sqBoss?: string;
  /** S-0c499a1 (villager-calm.ts): seconds each angry villager has been far from the player (gentle worlds). */
  vcalm?: Record<string, number>;
  /** S-0c499a1: the «walk away and it calms down» line was said in this world. */
  vtold?: 1;
  /** S-fbd6b06 (straw-target.ts): one straw practice target per village, placed once. */
  straw?: import('./straw-target.ts').StrawTarget[];
  /** S-2b06733: mob wind-ups aimed at each person so far (first-fight-tele.ts; stops counting at FIRST_TELES). */
  ftele?: Record<string, number>;
  /** S-d15d60b: the round in progress per person (target, hits, points) and each person's best round. */
  strawRound?: Record<string, { v: string; n: number; pts: number }>;
  strawBest?: Record<string, number>;
}

export const MOB_DEFS: Record<string, MobDef> = Object.fromEntries(
  (mobsJson as unknown as { mobs: MobDef[] }).mobs.map((m) => [m.id, m]),
);
export const MOB_IDS = Object.keys(MOB_DEFS);

/** RANGED-1: seconds a Family sling stone staggers a mob (data/ranged.json charge.sling.familyStagger). */
export const SLING_STAGGER: number = rangedJson.charge.sling.familyStagger;
export const FAMILY_MIN_TELE = 1.2;
export const HARDCORE_MIN_TELE = 0.6;
export const REST_SECONDS = 10;
export const TIRED_MAX = 100;
export const TIRED_FADE = 2;
export const MAX_MOBS = 12;
export const MAX_MOBS_PER_PLAYER = 6;
export const SPAWN_EVERY = 8;
export const SIGHT_COS = Math.cos((120 / 2) * (Math.PI / 180));

export interface CombatEnv {
  events: GameEvent[];
  heightAt: (x: number, z: number) => number;
}

/** Hand-lantern radius every player carries at night (Jacqueline lights hers automatically too). */
const HAND_LIGHT = 4.5;
/** Hand-lantern strength: below every mob's lightFear, so mistlings still come close — build fires to be safe. */
const HAND_LIGHT_K = 0.2;

export function isNight(state: GameState): boolean {
  return state.timeOfDay < 0.22 || state.timeOfDay > 0.78;
}

export function ensureCombat(state: GameState): CombatState {
  if (!state.combat) state.combat = { mobs: [], rest: {}, rng: (state.seed ^ 0x5bd1e995) >>> 0, seq: 0, spawnT: 0 };
  return state.combat;
}

export interface Pl {
  id: string;
  pos: Vec3;
  crouch: boolean;
  sprint: boolean;
  vitals: GameState['vitals'];
}

/** Every member in the room with a body in the world (the active one and the slices). */
export function playersOf(state: GameState): Pl[] {
  const out: Pl[] = [];
  const push = (id: string, p: GameState['player'], v: GameState['vitals']) =>
    out.push({ id, pos: p.position, crouch: !!p.crouching, sprint: !!p.sprinting, vitals: v });
  // Offline members sleep in place and are invulnerable: not seen, not hit, cannot press stations (server rooms keep
  // the seed host as the active slot even while nobody plays it).
  if (state.players?.[state.activeId]?.online !== false) push(state.activeId, state.player, state.vitals);
  for (const [id, s] of Object.entries(state.slices ?? {})) {
    const meta = state.players?.[id];
    if (meta && meta.online === false) continue;
    if (s?.player && s.vitals) push(id, s.player, s.vitals);
  }
  return out;
}

export interface Light {
  x: number;
  z: number;
  r: number;
  /** Peak strength (1 = fire / lantern). A hand lantern is weak: it keeps you seen, not safe. */
  k?: number;
}

/** All light sources this tick. Daylight counts as light everywhere (the Murk does not stay in the sun). */
export function lightSources(state: GameState): Light[] {
  const L: Light[] = [];
  if (state.camp) L.push({ x: state.camp.x, z: state.camp.z, r: 9 });
  for (const b of state.builds ?? []) {
    if (b.id === 'campfire') L.push({ x: b.x, z: b.z, r: 8 });
    else if (b.id === 'furnace') L.push({ x: b.x, z: b.z, r: 6 });
  }
  for (const v of state.villages ?? []) {
    const c = (v as { center?: { x: number; z: number } }).center;
    if (c) L.push({ x: c.x, z: c.z, r: 16 });
  }
  const st = state.story as { lanternLit?: boolean; sites?: { lantern?: { x: number; z: number } } } | undefined;
  if (st?.lanternLit && st.sites?.lantern) L.push({ x: st.sites.lantern.x, z: st.sites.lantern.z, r: 16 });
  if (isNight(state)) for (const p of playersOf(state)) L.push({ x: p.pos.x, z: p.pos.z, r: HAND_LIGHT, k: HAND_LIGHT_K });
  return L;
}

/** 0..1 light at a point: 1 at a source, fading to 0 at its radius. Day = at least 0.6 everywhere. */
export function lightAt(state: GameState, x: number, z: number, sources = lightSources(state), withDaylight = true): number {
  let best = withDaylight && !isNight(state) ? 0.6 : 0;
  for (const s of sources) {
    const d = Math.hypot(x - s.x, z - s.z);
    if (d < s.r) best = Math.max(best, (1 - d / s.r) * (s.k ?? 1));
  }
  return best;
}

export function teleSeconds(state: GameState, def: MobDef): number {
  return gentle(state) ? Math.max(FAMILY_MIN_TELE, def.attack.tele) : Math.max(HARDCORE_MIN_TELE, def.attack.teleHC);
}

export function spawnMob(state: GameState, id: string, x: number, z: number, env: CombatEnv): MobState | null {
  const def = MOB_DEFS[id];
  const c = ensureCombat(state);
  if (!def || c.mobs.length >= MAX_MOBS) return null;
  const bar = gentle(state) ? def.calm : def.hp;
  const m: MobState = {
    uid: `m${++c.seq}`,
    id,
    x,
    y: env.heightAt(x, z),
    z,
    yaw: 0,
    mode: 'idle',
    t: 0,
    bar,
    barMax: bar,
    target: null,
    home: { x, z },
  };
  c.mobs.push(m);
  env.events.push({ type: 'mob', name: 'spawn', uid: m.uid, mob: id, x, z, yaw: 0 });
  return m;
}

export function setMode(m: MobState, mode: MobMode): void {
  if (m.mode !== mode) {
    m.mode = mode;
    m.t = 0;
  }
}

function inShape(m: MobState, a: MobAttack, px: number, pz: number): boolean {
  return inShapeAt(m.aim ?? { x: m.x, z: m.z, yaw: m.yaw }, a, px, pz);
}

export function inShapeAt(aim: { x: number; z: number; yaw: number }, a: Pick<MobAttack, 'shape' | 'radius' | 'length' | 'angle'>, px: number, pz: number): boolean {
  const dx = px - aim.x;
  const dz = pz - aim.z;
  const d = Math.hypot(dx, dz);
  if (a.shape === 'circle') return d <= a.radius;
  const fx = Math.sin(aim.yaw);
  const fz = Math.cos(aim.yaw);
  const along = dx * fx + dz * fz;
  if (a.shape === 'strip') {
    const side = Math.abs(dx * fz - dz * fx);
    return along >= 0 && along <= a.length && side <= a.radius * 0.5;
  }
  // cone
  if (d > Math.max(a.radius, a.length)) return false;
  if (d < 0.3) return true;
  return along / d >= Math.cos(a.angle / 2);
}

/** Can mob m perceive player p right now? */
export function perceives(state: GameState, m: MobState, p: Pl, light: number): boolean {
  const def = MOB_DEFS[m.id]!;
  const dx = p.pos.x - m.x;
  const dz = p.pos.z - m.z;
  const d = Math.hypot(dx, dz);
  const hear = def.hear * (p.sprint ? 1.6 : p.crouch ? 0.35 : 1);
  if (d <= hear) return true;
  const sight = def.sight * (light > 0.3 ? 1.3 : isNight(state) ? 0.7 : 1);
  if (d > sight) return false;
  const fx = Math.sin(m.yaw);
  const fz = Math.cos(m.yaw);
  return d < 1 || (dx * fx + dz * fz) / d >= SIGHT_COS;
}

function hitPlayer(state: GameState, m: MobState, def: MobDef, p: Pl, env: CombatEnv, tc?: TacCtx | null): void {
  if (tc) TACTICS[def.role ?? '']?.onHit?.(tc, p);
  strikePlayer(state, p, def.attack.fatigue, def.attack.dmg, env, (name, extra) => ({ type: 'mob', name, uid: m.uid, mob: m.id, x: p.pos.x, z: p.pos.z, yaw: name === 'rest' ? 0 : m.yaw, ...extra }));
}

/** One hit on a player, the same rule for mobs and bosses: Family = stamina + tiredness (never health), Hardcore = health. */
export function strikePlayer(
  state: GameState,
  p: Pl,
  fatigue: number,
  dmg: number,
  env: CombatEnv,
  mk: (name: string, extra: { pid: string }) => GameEvent,
): void {
  if (!targetable(state, p.id)) return; // K9: the child is never hit in Family / Classic
  const c = ensureCombat(state);
  if (gentle(state)) {
    p.vitals.stamina = Math.max(0, p.vitals.stamina - fatigue);
    const tired = (c.tired ??= {});
    tired[p.id] = Math.min(TIRED_MAX, (tired[p.id] ?? 0) + fatigue * 1.5);
    env.events.push(mk('tire', { pid: p.id }));
    if (tired[p.id]! >= TIRED_MAX && !(c.rest[p.id]! > 0)) {
      tired[p.id] = 0;
      c.rest[p.id] = REST_SECONDS;
      env.events.push(mk('rest', { pid: p.id }));
    }
  } else {
    if (shielded(state, p.id)) return; // K7: 5 s respawn shield after a knock-out
    p.vitals.hp = Math.max(0, p.vitals.hp - dmg);
    env.events.push({ type: 'fx', name: 'hurt', x: p.pos.x, y: p.pos.y, z: p.pos.z, pid: p.id });
    // K7: one knock-out rule (shared/combat/hardcore.ts): camp, 30 % health, every item kept, spot remembered.
    if (p.vitals.hp <= 0) knockOut(state, p.id, p.pos, p.vitals, 'mob', env.heightAt, env.events);
  }
}

export function moveToward(m: MobState, tx: number, tz: number, speed: number, dt: number, env: CombatEnv, away = false): void {
  let dx = tx - m.x;
  let dz = tz - m.z;
  const d = Math.hypot(dx, dz) || 1;
  if (away) {
    dx = -dx;
    dz = -dz;
  }
  m.yaw = Math.atan2(dx, dz);
  const step = Math.min(speed * dt, away ? speed * dt : Math.max(0, d - 0.8));
  m.x += (dx / d) * step;
  m.z += (dz / d) * step;
  m.y = env.heightAt(m.x, m.z);
}

/** Calm (Family) or damage (Hardcore) a mob. Returns true when this finished it. */
export function hurtMob(state: GameState, m: MobState, amount: number, env: CombatEnv, how: HitHow): boolean {
  if (m.mode === 'dissolve' || m.mode === 'calmed') return false;
  const def = MOB_DEFS[m.id]!;
  if (how === 'net' && def.netHold !== undefined) amount *= def.netHold; // K3: a swarm slips through the mesh
  m.bar = Math.max(0, m.bar - amount);
  env.events.push({ type: 'mob', name: 'hit', uid: m.uid, mob: m.id, x: m.x, z: m.z, yaw: m.yaw, how });
  if (m.bar <= 0) {
    TACTICS[def.role ?? '']?.onEnd?.(state, m, env);
    if (def.kind === 'murk') {
      setMode(m, 'dissolve');
      env.events.push({ type: 'mob', name: 'dissolve', uid: m.uid, mob: m.id, x: m.x, z: m.z, yaw: m.yaw });
    } else {
      setMode(m, 'calmed');
      env.events.push({ type: 'mob', name: 'calmed', uid: m.uid, mob: m.id, x: m.x, z: m.z, yaw: m.yaw });
    }
    packLoss(ensureCombat(state).mobs, m, (o) => setMode(o, 'idle')); // K8: half the pack down → the rest regroup
    return true;
  }
  if (how === 'net' || how === 'lasso') setMode(m, 'stagger');
  else if (how === 'sling' && state.familyMode && m.mode !== 'stagger') { setMode(m, 'stagger'); m.t = 1.6 - SLING_STAGGER; } // RANGED-1: a stone staggers (Family)
  else if (how === 'dart' && gentle(state)) setMode(m, 'sleep');
  return false;
}

/** Projectile / lasso hit test against mobs. Returns the mob hit (if any). */
export function hitMobAt(
  state: GameState,
  x: number,
  y: number,
  z: number,
  how: HitHow,
  env: CombatEnv,
  radius = 1.6,
  amount?: number,
  /** Vertical reach around the chest (m). RANGED-1 R5: new stones / arrows pass 0.9; everything else keeps 2.2. */
  vtol = 2.2,
): MobState | BossState | null {
  const c = state.combat;
  if (!c) return null;
  // Bows, crossbows and melee are Hardcore-only (Family and Classic never harm anyone).
  if (gentle(state) && (how === 'bow' || how === 'crossbow' || how === 'melee')) return null;
  for (const m of c.mobs) {
    if (m.mode === 'dissolve' || m.mode === 'calmed') continue;
    if (Math.hypot(m.x - x, m.z - z) < radius && Math.abs(m.y + 0.6 - y) < vtol) {
      hurtMob(state, m, amount ?? HIT_AMOUNT[how] ?? 20, env, how);
      return m;
    }
  }
  return hitBossAt(state, x, y, z, how, env, radius, amount);
}

function nightSpawn(state: GameState, c: CombatState, dt: number, env: CombatEnv, players: Pl[], sources: Light[]): void {
  c.spawnT += dt;
  if (c.spawnT < SPAWN_EVERY) return;
  c.spawnT = 0;
  if (!isNight(state) || !players.length) return;
  const rng = createRng(0);
  rng.setState(c.rng);
  const cap = Math.min(MAX_MOBS, MAX_MOBS_PER_PLAYER * players.length);
  const p = players[Math.floor(rng.next() * players.length)]!;
  const near = c.mobs.filter((m) => Math.hypot(m.x - p.pos.x, m.z - p.pos.z) < 45).length;
  if (c.mobs.length >= cap || near >= MAX_MOBS_PER_PLAYER) {
    c.rng = rng.getState();
    return;
  }
  // A dark spot 25–40 m from the player; a few tries, then give up until the next timer.
  for (let tries = 0; tries < 6; tries++) {
    const a = rng.next() * Math.PI * 2;
    const r = 25 + rng.next() * 15;
    const x = p.pos.x + Math.cos(a) * r;
    const z = p.pos.z + Math.sin(a) * r;
    if (lightAt(state, x, z, sources) > 0.05) continue;
    const roll = rng.next();
    const id0 = roll < 0.7 ? 'mist_wisp' : roll < 0.9 ? 'shadow_leaper' : 'murk_swarm';
    const id = wildSpawnId(state, id0); // CQ2b: grounded worlds swap the Murk creature (off by default)
    const def = id ? MOB_DEFS[id] : undefined;
    if (!def) break;
    const n = id0 === 'mist_wisp' ? def.pack[0] + Math.floor(rng.next() * (def.pack[1] - def.pack[0] + 1)) : 1;
    const group: MobState[] = [];
    for (let i = 0; i < n && c.mobs.length < cap; i++) {
      const m = spawnMob(state, def.id, x + (rng.next() - 0.5) * 3, z + (rng.next() - 0.5) * 3, env);
      if (m) group.push(m);
    }
    tagPack(group); // K8
    break;
  }
  c.rng = rng.getState();
}

/** One world step for every mob. Call once per tick from the shared world update. */
export function tickMobs(state: GameState, dt: number, env: CombatEnv): void {
  const c = ensureCombat(state);
  const players = playersOf(state);
  const sources = lightSources(state);
  for (const [pid, left] of Object.entries(c.rest)) {
    const l = left - dt;
    if (l <= 0) {
      delete c.rest[pid];
      const p = players.find((q) => q.id === pid);
      if (p) p.vitals.stamina = Math.max(p.vitals.stamina, p.vitals.maxStamina * 0.6);
    } else c.rest[pid] = l;
  }
  if (c.tired) for (const pid of Object.keys(c.tired)) {
    c.tired[pid] = Math.max(0, c.tired[pid]! - TIRED_FADE * dt);
    if (!c.tired[pid]) delete c.tired[pid];
  }
  nightSpawn(state, c, dt, env, players, sources);
  tickZones(state, dt, env, players);
  tickPatches(state, players, sources, dt, env);
  const awake = players.filter((p) => !(c.rest[p.id]! > 0));
  tickNests(state, dt, env, awake);
  scarePrey(state, c.mobs, MOB_DEFS); // K8: predators make land animals bolt

  for (let i = c.mobs.length - 1; i >= 0; i--) {
    const m = c.mobs[i]!;
    const def = MOB_DEFS[m.id];
    if (!def) {
      c.mobs.splice(i, 1);
      continue;
    }
    m.t += dt;
    if (m.wt) delete m.wt; // C-B1e: set again by WaitTurn while it still waits
    // The Murk melts in daylight too; animals and people only react to fires and lanterns.
    const light = lightAt(state, m.x, m.z, sources, def.kind === 'murk' && !m.k?.dg); // K4: dungeon rooms are indoors (no daylight)
    // Finished mobs leave the world.
    if (m.mode === 'dissolve') {
      if (m.t > 1.2) c.mobs.splice(i, 1);
      continue;
    }
    if (m.mode === 'calmed') {
      if (m.t > 6) c.mobs.splice(i, 1);
      continue;
    }
    // The Murk melts in light (sunrise included); others back off from it.
    if (def.lightFear <= 1 && light >= def.lightFear) {
      if (def.kind === 'murk') {
        m.bar = Math.max(0, m.bar - dt * 60 * light);
        if (m.bar <= 0) {
          TACTICS[def.role ?? '']?.onEnd?.(state, m, env);
          setMode(m, 'dissolve');
          env.events.push({ type: 'mob', name: 'dissolve', uid: m.uid, mob: m.id, x: m.x, z: m.z, yaw: m.yaw });
          continue;
        }
      }
      if (m.mode !== 'stagger' && m.mode !== 'sleep') setMode(m, 'flee');
    }
    if (m.mode === 'stagger') {
      if (m.t > 1.6) setMode(m, 'recover');
      continue;
    }
    if (m.mode === 'sleep') {
      if (m.t > 5) setMode(m, 'idle');
      continue;
    }
    if (m.mode === 'flee') {
      const src = sources.reduce<Light | null>((b, s) => {
        const d = Math.hypot(m.x - s.x, m.z - s.z);
        return d < s.r && (!b || d < Math.hypot(m.x - b.x, m.z - b.z)) ? s : b;
      }, null);
      if (src) moveToward(m, src.x, src.z, def.run, dt, env, true);
      if (light < def.lightFear * 0.6 && m.t > 1.5) setMode(m, 'idle');
      if (m.t > 12) {
        TACTICS[def.role ?? '']?.onEnd?.(state, m, env);
        c.mobs.splice(i, 1); // ran off for good
        env.events.push({ type: 'mob', name: 'gone', uid: m.uid, mob: m.id, x: m.x, z: m.z, yaw: m.yaw });
      }
      continue;
    }

    const target = m.target ? awake.find((p) => p.id === m.target) ?? null : null;
    const tac = def.role ? TACTICS[def.role] : undefined;
    const tc: TacCtx | null = tac
      ? { state, m, def, env, dt, awake, sources, target, move: (x, z, sp, away) => moveToward(m, x, z, sp, dt, env, away), mode: (md) => setMode(m, md) }
      : null;
    if (tac?.pre && tc && tac.pre(tc)) continue;
    const x: ModeCtx = { state, c, m, def, env, dt, awake, sources, target, tac, tc, busy: false };
    if ((c.bt ?? BT_DEFAULT).includes(m.id)) brainStep(x); // C-B1: behaviour tree (mob-brain.ts)
    else fsmStep(x);
  }
  const jac = state.companions?.jacqueline;
  const people = players.map((p) => ({ x: p.pos.x, z: p.pos.z, r: isChildMember(state, p.id) ? CHILD_R : PERSON_R }));
  if (jac && jac.controller === 'ai') people.push({ x: jac.x, z: jac.z, r: CHILD_R });
  if (state.pet) people.push({ x: state.pet.x, z: state.pet.z, r: PET_R }); // K4: Luna is solid too
  trackMotion(state, dt); // K2: how fast every creature walks (aim-lead.ts)
  separateMobs(state, c.mobs, dt, env, people); // CQ2 locomotion: no creature inside another, a person or a trunk (separation.ts)
}

/** One mob's context for its main mode step: shared by the switch below and the C-B1 behaviour tree (mob-brain.ts). */
export interface ModeCtx {
  state: GameState;
  c: CombatState;
  m: MobState;
  def: MobDef;
  env: CombatEnv;
  dt: number;
  awake: Pl[];
  sources: Light[];
  target: Pl | null;
  tac: (typeof TACTICS)[string] | undefined;
  tc: TacCtx | null;
  /** Idle: the mob is walking back home this tick (set by homeStep). */
  busy: boolean;
}

/**
 * The main mode steps as small named pieces (C-B1). Booleans: true = this step handled the tick. The switch in
 * fsmStep and the behaviour tree in mob-brain.ts call exactly these, so both give bit-identical rooms.
 */
export const MODE_STEPS = {
  /** K8: mobs away from home walk back before wandering. */
  homeStep(x: ModeCtx): void {
    const { m, def, dt, env } = x;
    x.busy = homeStep(m, def, dt, (tx, tz, sp) => moveToward(m, tx, tz, sp, dt, env));
  },
  /** Idle: the nearest perceived player becomes the target (K8: regrouping mobs ignore players; the pack notices together). */
  noticeSeen(x: ModeCtx): boolean {
    const { state, c, m, env, awake, sources, tac, tc } = x;
    if (regrouping(m)) return false;
    const seen = awake
      .filter((p) => targetable(state, p.id) && perceives(state, m, p, lightAt(state, p.pos.x, p.pos.z, sources)))
      .sort((a, b) => Math.hypot(a.pos.x - m.x, a.pos.z - m.z) - Math.hypot(b.pos.x - m.x, b.pos.z - m.z))[0];
    if (!seen) return false;
    m.target = seen.id;
    setMode(m, 'notice');
    env.events.push({ type: 'mob', name: 'notice', uid: m.uid, mob: m.id, x: m.x, z: m.z, yaw: m.yaw });
    if (tac?.onNotice && tc) tac.onNotice({ ...tc, target: seen });
    alertPack(c.mobs, m, seen.id, env, (o) => setMode(o, 'notice'));
    return true;
  },
  /** K8b: Hardcore night Murk prowls toward members (prowl.ts). */
  prowl(x: ModeCtx): boolean {
    return prowlStep(x.state, x.m, x.def, x.awake, x.sources, x.dt, x.env);
  },
  /** Wander slowly around home. */
  wander(x: ModeCtx): void {
    const { m, def, dt, env } = x;
    const a = Math.sin(m.t * 0.4 + m.uid.length) * Math.PI;
    moveToward(m, m.home.x + Math.cos(a) * 4, m.home.z + Math.sin(a) * 4, def.walk * 0.5, dt, env);
  },
  /** Notice: face the target for 0.6 s, then approach. */
  notice(x: ModeCtx): void {
    const { m, target } = x;
    if (!target) setMode(m, 'idle');
    else {
      m.yaw = Math.atan2(target.pos.x - m.x, target.pos.z - m.z);
      if (m.t > 0.6) setMode(m, 'approach');
    }
  },
  /** K8: territory — no chase past the leash. */
  leash(x: ModeCtx): boolean {
    return overLeash(x.m, (o) => setMode(o, 'idle'));
  },
  /** The target is gone or far out of sight: give up. */
  dropLost(x: ModeCtx): boolean {
    const { m, def, target } = x;
    if (target && Math.hypot(target.pos.x - m.x, target.pos.z - m.z) <= def.sight * 1.8) return false;
    m.target = null;
    setMode(m, 'idle');
    return true;
  },
  /** Tactics may send the mob somewhere else first (flank, orbit, keep distance). */
  tacticHold(x: ModeCtx): boolean {
    const { m, target, tac, tc, dt, env } = x;
    if (!target || !tac?.goal || !tc) return false;
    const goal = tac.goal(tc, target, Math.hypot(target.pos.x - m.x, target.pos.z - m.z));
    if (!goal?.hold) return false;
    moveToward(m, goal.x, goal.z, goal.speed, dt, env, !!goal.away);
    return true;
  },
  /** In reach: fix the aim and start the telegraph (a cone or strip must reach; a circle is thrown at range). */
  windUp(x: ModeCtx): boolean {
    const { state, m, def, env, target } = x;
    if (!target) return false;
    const d = Math.hypot(target.pos.x - m.x, target.pos.z - m.z);
    const a = def.attack;
    if (d > reachOf(def)) return false;
    m.yaw = Math.atan2(target.pos.x - m.x, target.pos.z - m.z);
    // Cones and strips start at the mob; a circle lands where the target stood when the wind-up began
    // (step out of it before the telegraph ends).
    m.aim = a.shape === 'circle' ? { x: target.pos.x, z: target.pos.z, yaw: m.yaw } : { x: m.x, z: m.z, yaw: m.yaw };
    setMode(m, 'telegraph');
    const tl = startTele(state, m, def, target.id); // S-2b06733 a person's first fight: wind-ups a little slower
    env.events.push({
      type: 'mob',
      name: 'telegraph',
      uid: m.uid,
      mob: m.id,
      x: m.aim.x,
      z: m.aim.z,
      yaw: m.yaw,
      shape: a.shape,
      radius: a.radius,
      length: a.length,
      angle: a.angle,
      dur: tl,
    });
    return true;
  },
  /**
   * C-B1c take turns (tree only, mobs with `turns`): in reach while TURN_LIMIT others already wind up or strike at the
   * same player → circle just outside reach, facing them, until a slot frees (Family/Classic 1, Hardcore 2).
   */
  waitTurn(x: ModeCtx): boolean {
    const { state, c, m, def, dt, env, target } = x;
    if (!def.turns || !target) return false;
    const reach = reachOf(def);
    if (Math.hypot(target.pos.x - m.x, target.pos.z - m.z) > reach + TURN_RING) return false;
    let busy = 0;
    for (const o of c.mobs) if (o !== m && o.target === target.id && (o.mode === 'telegraph' || o.mode === 'attack')) busy++;
    if (busy < turnLimit(state)) return false;
    const side = m.uid.charCodeAt(m.uid.length - 1) % 2 ? 1 : -1;
    const ang = Math.atan2(m.x - target.pos.x, m.z - target.pos.z) + side * 0.7;
    const r = reach + TURN_RING;
    moveToward(m, target.pos.x + Math.sin(ang) * (r + 0.8), target.pos.z + Math.cos(ang) * (r + 0.8), def.walk * 0.8, dt, env);
    m.yaw = Math.atan2(target.pos.x - m.x, target.pos.z - m.z);
    m.wt = 1;
    return true;
  },
  /** Close in: run when far, walk when near. */
  chase(x: ModeCtx): void {
    const { m, def, dt, env, target } = x;
    if (!target) return;
    const d = Math.hypot(target.pos.x - m.x, target.pos.z - m.z);
    moveToward(m, target.pos.x, target.pos.z, d > 8 ? def.run : def.walk, dt, env);
  },
  /** The telegraph ends: strike everyone inside the shape (Family: stamina only, rules.ts). */
  telegraph(x: ModeCtx): void {
    const { state, m, def, env, awake, tac, tc } = x;
    if (m.t < teleOf(state, m, def)) return; // S-2b06733
    delete m.tl;
    setMode(m, 'attack');
    env.events.push({ type: 'mob', name: 'attack', uid: m.uid, mob: m.id, x: m.x, z: m.z, yaw: m.yaw });
    if (tac?.onStrike && tc) tac.onStrike(tc);
    for (const p of awake) if (inShape(m, def.attack, p.pos.x, p.pos.z)) hitPlayer(state, m, def, p, env, tc);
    // C-B1j: the target stepped out of the wind-up just in time (still close, but outside the shape) = a dodge
    const tg = x.target;
    if (tg && !inShape(m, def.attack, tg.pos.x, tg.pos.z) && Math.hypot(tg.pos.x - m.x, tg.pos.z - m.z) < reachOf(def) + DODGE_NEAR) {
      env.events.push({ type: 'mob', name: 'dodged', uid: m.uid, mob: m.id, x: tg.pos.x, z: tg.pos.z, yaw: m.yaw, how: tg.id });
    }
  },
  attack(x: ModeCtx): void {
    const { m, tac, tc } = x;
    const hit = tac?.attackStep && tc ? tac.attackStep(tc) : undefined;
    if (hit === 'stagger' || hit === 'rammed') {
      setMode(m, 'stagger');
      m.t = hit === 'stagger' ? -1.4 : 1.6 - RAM_STAGGER; // a tree stuns 3 s, a person 1 s (stagger ends at 1.6)
      return;
    }
    if (m.t > (tac?.attackDur ?? 0.35)) setMode(m, 'recover');
  },
  recover(x: ModeCtx): void {
    if (x.m.t > x.def.attack.recover) setMode(x.m, x.target ? 'approach' : 'idle');
  },
};

/** How close a mob must be to start its wind-up: a cone or strip must reach; a circle is thrown at range. */
export function reachOf(def: MobDef): number {
  const a = def.attack;
  return a.shape === 'circle' ? a.range : Math.min(a.range, Math.max(a.radius, a.length) * 0.9);
}

/** C-B1j: a target outside the strike shape but within reach + this (m) at the strike has dodged it. */
export const DODGE_NEAR = 3;

/** C-B1c: waiting mobs circle this far outside their reach. */
export const TURN_RING = 1.2;
/** C-B1c: how many mobs may wind up / strike at one player at once (Family and Classic 1, Hardcore 2). */
export const turnLimit = (state: GameState): number => (gentle(state) ? 1 : 2);

/** The B1 state machine: one main step per mode. */
function fsmStep(x: ModeCtx): void {
  const S = MODE_STEPS;
  switch (x.m.mode) {
    case 'idle':
      S.homeStep(x);
      if (!S.noticeSeen(x) && !x.busy && !S.prowl(x)) S.wander(x);
      break;
    case 'notice':
      S.notice(x);
      break;
    case 'approach':
      if (S.leash(x) || S.dropLost(x) || S.tacticHold(x) || S.windUp(x)) break;
      S.chase(x);
      break;
    case 'telegraph':
      S.telegraph(x);
      break;
    case 'attack':
      S.attack(x);
      break;
    case 'recover':
      S.recover(x);
      break;
  }
}

/** Mobs a client should draw: everything, in a stable order (for renderers and tests). */
export function visibleMobs(state: GameState): readonly MobState[] {
  return state.combat?.mobs ?? [];
}
