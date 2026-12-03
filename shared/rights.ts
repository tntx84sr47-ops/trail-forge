/**
 * W1 part 1 — landmarks and the rights matrix (one place, used by the rules and by the server alike).
 *
 * Landmark: a building the world keeps for everybody (village hall/hearth/shrine, regional lanterns). ×100 HP,
 * heals by itself, never decays, nobody builds within 15 m, a Family world never damages it, nobody can demolish it.
 *
 * Rights: every storage/door/building has an access level — personal, family, public — and every act is decided by
 * `can(state, pid, act, target)`. Old pieces without `access` keep the old behaviour (locked = personal, else public).
 * Every sensitive act is written to a short change log so the family can see who did what.
 */
import type { GameState, PlacedBuild } from './types.ts';
import type { VillageBuilding, VillageState } from './villages/types.ts';

export const LANDMARK_HP_MUL = 100;
export const LANDMARK_CLEAR_R = 15;
/** A damaged landmark is whole again after this many sim seconds. */
export const LANDMARK_HEAL_SEC = 300;
export const LANDMARK_TYPES: ReadonlySet<string> = new Set(['hall', 'hearth', 'shrine']);

export type Access = 'personal' | 'family' | 'public';
export type Act = 'use' | 'store_put' | 'store_take' | 'repair' | 'demolish' | 'lock' | 'setAccess';
export type Role = 'owner' | 'host' | 'adult' | 'child' | 'guest';

export interface RightsTarget {
  owner?: string;
  locked?: boolean;
  access?: Access;
  landmark?: boolean;
}

export interface ChangeLogEntry {
  t: number;
  pid: string;
  act: string;
  target: string;
  detail?: string;
}
export const CHANGE_LOG_MAX = 100;

export const isAccess = (v: unknown): v is Access => v === 'personal' || v === 'family' || v === 'public';

/** Legacy pieces: locked → personal, otherwise open to everybody. */
export function accessOf(t: RightsTarget): Access {
  if (t.landmark) return 'public';
  return t.access ?? (t.locked ? 'personal' : 'public');
}

export function roleOf(state: GameState, pid: string, t: RightsTarget): Role {
  if (t.owner && t.owner === pid) return 'owner';
  const m = state.players[pid];
  if (!m) return 'guest';
  if (m.host) return 'host';
  return m.profile === 'adult' ? 'adult' : 'child';
}

/** The matrix. Rows: role; columns: act, per access level. Landmarks answer before it. */
const ALLOW: Record<Access, Record<Role, readonly Act[]>> = {
  personal: {
    owner: ['use', 'store_put', 'store_take', 'repair', 'demolish', 'lock', 'setAccess'],
    host: [],
    adult: [],
    child: [],
    guest: [],
  },
  family: {
    owner: ['use', 'store_put', 'store_take', 'repair', 'demolish', 'lock', 'setAccess'],
    host: ['use', 'store_put', 'store_take', 'repair', 'demolish', 'setAccess'],
    adult: ['use', 'store_put', 'store_take', 'repair'],
    child: ['use', 'store_put', 'repair'],
    guest: [],
  },
  public: {
    owner: ['use', 'store_put', 'store_take', 'repair', 'demolish', 'lock', 'setAccess'],
    host: ['use', 'store_put', 'store_take', 'repair', 'demolish', 'setAccess'],
    adult: ['use', 'store_put', 'store_take', 'repair'],
    child: ['use', 'store_put', 'repair'],
    guest: ['use', 'store_put'],
  },
};

/** Ownerless old pieces: everybody counts as an owner of an open piece (the legacy rule). */
export function can(state: GameState, pid: string, act: Act, t: RightsTarget): boolean {
  if (t.landmark) return act === 'use' || act === 'store_put' || act === 'repair';
  const access = accessOf(t);
  if (!t.owner && access === 'public') return act !== 'setAccess' || !!state.players[pid];
  if (!t.owner && access !== 'public') {
    const m = state.players[pid];
    return !!m && (act === 'use' || act === 'repair' || act === 'store_put' || (act === 'store_take' && access === 'family' && m.profile === 'adult'));
  }
  return ALLOW[access][roleOf(state, pid, t)].includes(act);
}

export function logChange(state: GameState, pid: string, act: string, target: string, detail?: string): void {
  const log = (state.changeLog ??= []);
  log.push({ t: Math.floor(state.simTime), pid, act, target, ...(detail ? { detail } : {}) });
  while (log.length > CHANGE_LOG_MAX) log.shift();
}

// ---------- landmarks ----------

export const isLandmark = (b: { landmark?: boolean }): boolean => !!b.landmark;

/** Marks the village hall/hearth/shrine as landmarks (idempotent; also fixes a landmark that is not yet built). */
export function markVillageLandmarks(villages: VillageState[]): void {
  for (const v of villages) for (const b of v.buildings) if (LANDMARK_TYPES.has(b.type) && !b.landmark) makeVillageLandmark(b);
}

export function makeVillageLandmark(b: VillageBuilding): void {
  const wasFull = b.hp >= b.maxHp;
  b.landmark = true;
  b.maxHp = Math.max(b.maxHp, 100) * LANDMARK_HP_MUL;
  b.hp = wasFull || b.stage === 'done' ? b.maxHp : b.hp;
}

/** Damage every source must go through: landmarks lose nothing in Family and hardly anything otherwise. */
export function applyBuildingDamage(b: { hp: number; maxHp?: number; landmark?: boolean }, amount: number, familyMode: boolean, floor = 10): number {
  if (b.landmark && familyMode) return 0;
  const before = b.hp;
  b.hp = Math.max(floor, b.hp - Math.max(0, amount));
  return before - b.hp;
}

export function nearLandmark(state: GameState, x: number, z: number): boolean {
  for (const v of state.villages) for (const b of v.buildings) if (b.landmark && Math.hypot(b.x - x, b.z - z) < LANDMARK_CLEAR_R) return true;
  for (const b of state.builds) if (b.landmark && Math.hypot(b.x - x, b.z - z) < LANDMARK_CLEAR_R) return true;
  return false;
}

/** Heals landmarks (village ones and player-built ones) completely within LANDMARK_HEAL_SEC. */
export function tickLandmarks(state: GameState, dt: number): void {
  for (const v of state.villages)
    for (const b of v.buildings) {
      if (!b.landmark || b.hp >= b.maxHp) continue;
      b.hp = Math.min(b.maxHp, b.hp + (b.maxHp * dt) / LANDMARK_HEAL_SEC);
    }
}

export const landmarkMaxHp = (baseMax: number): number => baseMax * LANDMARK_HP_MUL;

export type { PlacedBuild };
