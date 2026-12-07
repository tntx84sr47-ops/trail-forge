/**
 * B1 K9 — companions in combat (docs/B1.md "K9").
 *
 * - The child is never a target in Family / Classic: a member with the child profile or playing Jacqueline is not
 *   picked by mobs or bosses, and a hit that would reach them does nothing (they still count as "present" for boss
 *   puzzles and stations). Adam (state.companion, carried or walking) is never a combat member at all.
 * - Jacqueline (AI) orders: follow, wait ("stay") and guard (stays where ordered and keeps that spot calm).
 *   In Family / Classic she helps calm: mobs and bosses within SOOTHE_R of her that are after a player lose calm in
 *   gentle pulses every PULSE seconds (she talks to them softly). In Hardcore she does not fight: she hides behind
 *   the hero (jacqueline.ts) — she is a child.
 * - Pets assist by training level: until the Pets training exists, the level is the number of skills the pet has in
 *   data/pets.json (Luna 4, Bagel 2); a pet following or helping within SOOTHE_R adds PET_PER_SKILL × level per pulse.
 * - Companions never die: the AI Jacqueline is invulnerable, pets take no damage; when a telegraph is about to land
 *   on them they step out of it (retreat behind the hero) instead of taking the hit.
 * Deterministic: no RNG; pulses run on a dt accumulator in `combat.cmp`.
 */
import type { GameEvent, GameState } from '../types.ts';
import petsJson from '../../data/pets.json';
import { gentle } from './rules.ts';
import { ensureCombat, hurtMob, inShapeAt, MOB_DEFS, type CombatEnv, type MobState } from './mobs.ts';
import { hurtBoss, BOSS_DEFS, type BossState } from './bosses.ts';

export const SOOTHE_R = 6;
export const PULSE = 1;
export const JAC_SOOTHE = 2;
export const PET_PER_SKILL = 0.25;
export const GUARD_R = 8;
export const DODGE_STEP = 2.5;

const PET_SKILLS: Record<string, number> = Object.fromEntries(
  ((petsJson as unknown as { pets: { id: string; skills: string[] }[] }).pets ?? []).map((p) => [p.id, p.skills.length]),
);
/** Training level of a pet (skills in data/pets.json until a Pets training exists). */
export const petLevel = (id: string): number => PET_SKILLS[id] ?? 0;

/**
 * Is member `pid` a child? A child profile or Jacqueline in a room; in single player, playing Jacqueline OR a child /
 * toddler device profile on its own character (J1 audit #6: `setSoloBody`). `parental.profile` is not used: it defaults
 * to 'child' even for adults.
 */
export function isChildMember(state: GameState, pid: string): boolean {
  const meta = state.players?.[pid];
  if (meta && (meta.profile === 'child' || meta.char === 'jacqueline')) return true;
  const k = kinds(state)[pid];
  if (k === 'child' || k === 'toddler') return true; // K13: the hello kind (age at registration) protects too
  if (pid === state.activeId && (state.player.id === 'jacqueline' || (state.combat as SoloBody | undefined)?.kid === 1)) return true;
  return false;
}

type SoloBody = { kid?: 1; tod?: 1; kinds?: Record<string, 'child' | 'toddler'> };

/** K13: member kinds from the hub hello (G5: the age asked at registration). Only child / toddler are kept. */
function kinds(state: GameState): Record<string, 'child' | 'toddler'> {
  return ((state.combat as SoloBody | undefined)?.kinds ?? {}) as Record<string, 'child' | 'toddler'>;
}

/**
 * K13: a room member's hello kind (room-sim join). It can only ADD protection: the hub already turns a child / toddler
 * label on an adult rule profile into 'adult' (G5), and 'adult' / 'guest' / unknown clears the stored kind.
 */
export function setMemberKind(state: GameState, pid: string, kind: string | null | undefined): void {
  const cs = ensureCombat(state) as SoloBody;
  if (kind === 'child' || kind === 'toddler') (cs.kinds ??= {})[pid] = kind;
  else if (cs.kinds?.[pid]) {
    delete cs.kinds[pid];
    if (!Object.keys(cs.kinds).length) delete cs.kinds;
  }
}

/** K13: is member `pid` a toddler (room hello kind, or the solo phone's chosen player)? Never a target, in any mode. */
export function isToddler(state: GameState, pid: string): boolean {
  if (kinds(state)[pid] === 'toddler') return true;
  return pid === state.activeId && (state.combat as SoloBody | undefined)?.tod === 1;
}
/**
 * J1 audit #6 (child safety without Jacqueline): the phone's chosen player (S1 device profile kind) tells single player
 * whether a child plays — on any character. 'child' / 'toddler' → never targeted in Family / Classic; 'adult' / 'guest'
 * clears it. null / undefined (unknown, or a network room: the server decides from the hub profile) changes nothing.
 * The client re-applies it every frame, so a loaded save can never carry another player's flag.
 */
export function setSoloBody(state: GameState, kind: string | null | undefined): void {
  if (kind == null) return;
  const cs = ensureCombat(state) as SoloBody;
  if (kind === 'child' || kind === 'toddler') cs.kid = 1;
  else if (cs.kid !== undefined) delete cs.kid;
  if (kind === 'toddler') cs.tod = 1; // K13
  else if (cs.tod !== undefined) delete cs.tod;
}

/** May a mob or boss pick / hit member `pid`? Never a child in Family / Classic; never a toddler at all (K13). */
export function targetable(state: GameState, pid: string): boolean {
  if (isToddler(state, pid)) return false;
  return !(gentle(state) && isChildMember(state, pid));
}

type CmpState = { cmp?: { t: number; guard?: { x: number; z: number } } };
const cmp = (state: GameState) => ((ensureCombat(state) as CmpState).cmp ??= { t: 0 });

/** Jacqueline guard order: remember the spot. Returns the fx event for the RU/EN banner. */
export function orderGuard(state: GameState, events: GameEvent[]): void {
  const j = state.companions.jacqueline;
  if (j.present === false) return; // LEAD J1: no companion, nothing to order
  j.mode = 'guard';
  cmp(state).guard = { x: j.x, z: j.z };
  events.push({ type: 'fx', name: 'jac:guard', x: j.x, y: j.y + 1.6, z: j.z });
}

const after = (o: { target?: string | null; mode: string }) => o.mode !== 'calmed' && o.mode !== 'dissolve' && o.mode !== 'defeated' && o.mode !== 'flee';

/** Once per tick (after mobs and bosses). */
export function tickCompanions(state: GameState, dt: number, env: CombatEnv): void {
  const c = state.combat as (ReturnType<typeof ensureCombat> & CmpState) | undefined;
  if (!c || (!c.mobs.length && !c.bosses?.length)) return;
  const j = state.companions.jacqueline;
  const ai = j.controller === 'ai' && j.present !== false; // LEAD J1
  // Guard: she holds the spot (jacqueline.ts treats 'guard' like 'wait'; soft-recall still applies there).
  const g = c.cmp?.guard;
  if (ai && j.mode === 'guard' && g && Math.hypot(j.x - g.x, j.z - g.z) > 0.5 && Math.hypot(j.x - g.x, j.z - g.z) < 30) {
    j.x = g.x;
    j.z = g.z;
  }
  // Retreat: step out of any telegraph about to land on her or the pet.
  const pet = state.pet;
  for (const who of [ai ? j : null, pet]) if (who) dodge(state, who, c.mobs, c.bosses ?? []);
  if (!gentle(state)) return;
  const k = cmp(state);
  k.t += dt;
  if (k.t < PULSE) return;
  k.t -= PULSE;
  const helpers: { x: number; z: number; amount: number; who: string }[] = [];
  if (ai && !j.mountedBehind) helpers.push({ x: j.x, z: j.z, amount: JAC_SOOTHE, who: 'jac' });
  if (pet && (pet.task === 'follow' || pet.task === 'help') && petLevel(pet.id) > 0) helpers.push({ x: pet.x, z: pet.z, amount: PET_PER_SKILL * petLevel(pet.id), who: pet.id });
  if (!helpers.length) return;
  const r2 = SOOTHE_R * SOOTHE_R;
  const guarding = ai && j.mode === 'guard';
  for (const m of c.mobs) {
    if (!after(m) || (!m.target && !guarding)) continue;
    for (const h of helpers) {
      const dx = m.x - h.x;
      const dz = m.z - h.z;
      if (dx * dx + dz * dz > (guarding && h.who === 'jac' ? GUARD_R * GUARD_R : r2)) continue;
      hurtMob(state, m, h.amount, env, 'soothe');
      if (m.mode === 'calmed' || m.mode === 'dissolve') break;
    }
  }
  for (const b of c.bosses ?? []) {
    if (!after(b) || !BOSS_DEFS[b.id]?.attacks.length) continue; // puzzle bosses are solved, not soothed
    for (const h of helpers) {
      if ((b.x - h.x) ** 2 + (b.z - h.z) ** 2 > (SOOTHE_R + 2) ** 2) continue;
      hurtBoss(state, b, h.amount, env, 'soothe');
    }
  }
}

function dodge(state: GameState, who: { x: number; z: number; y?: number }, mobs: readonly MobState[], bosses: readonly BossState[]): void {
  const p = state.player.position;
  for (const m of mobs) {
    if (m.mode !== 'telegraph' || !m.aim) continue;
    const a = MOB_DEFS[m.id]?.attack;
    if (a && inShapeAt(m.aim, a, who.x, who.z)) return stepOut(who, m.aim, p);
  }
  for (const b of bosses) {
    if (b.mode !== 'telegraph' || !b.cur || !b.aim) continue;
    const a = BOSS_DEFS[b.id]?.attacks.find((x) => x.id === b.cur);
    if (a && inShapeAt(b.aim, a, who.x, who.z)) return stepOut(who, b.aim, p);
  }
}
/** Move away from the attack's origin, toward the hero's side (a short hop, never through the hero). */
function stepOut(who: { x: number; z: number }, aim: { x: number; z: number }, hero: { x: number; z: number }): void {
  let dx = who.x - aim.x;
  let dz = who.z - aim.z;
  const d = Math.hypot(dx, dz) || 1;
  dx /= d;
  dz /= d;
  const hx = hero.x - who.x;
  const hz = hero.z - who.z;
  const hd = Math.hypot(hx, hz) || 1;
  who.x += (dx * 0.7 + (hx / hd) * 0.3) * DODGE_STEP;
  who.z += (dz * 0.7 + (hz / hd) * 0.3) * DODGE_STEP;
}
