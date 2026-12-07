/**
 * B1 K7 — Hardcore rules in one place (docs/B1.md "K7").
 *
 * Who may play Hardcore
 * - Rooms: the server lets only adult profiles create or enter a Hardcore room, and creating one needs a 4-digit PIN
 *   (server/world/hub.ts, S1); `validateForPlayer` (shared/multi.ts) rejects a child's `setFamily off` in any room.
 * - Single player: turning Family off needs the adult profile AND the PIN unlock (`unlockPin` action 'hardcore' sets
 *   `parental.hardcoreUnlocked`); Jacqueline / child profiles never. `hardcoreGate` is that check (create-game hook).
 *
 * Knock-out (Hardcore only; Family / Classic never lose health below the safe floor)
 * - 0 health = knocked out, not dead: wake at sleeping bag / bed / tent if claimed (G153), else starter camp, 30 % HP.
 *   Nothing is dropped and nothing is destroyed — bag, worn gear and broken gear stay (repairable, CLAUDE.md).
 * - The spot is remembered in `combat.downs[pid]` (x, z, cause, count) for a later loot-run design; until Viktor decides
 *   (coord/inbox-claude.md), the safe fallback is "keep everything".
 * - 5 s respawn shield: no damage right after waking (no knock-out loops at a camp under attack).
 * - Offline characters are invulnerable (mobs.ts `playersOf` skips them; `knockOut` refuses them too).
 * - PvE only: players never hurt each other (`canHurtPlayer` is false; PvP formulas are not live).
 */
import type { GameEvent, GameState, Vec3 } from '../types.ts';
import { ensureCombat } from './mobs.ts';
import { isToddler } from './companions.ts'; // K13
import { respawnAt } from '../spawn-bed.ts'; // ==== GROK:spawnBed ====

export const KO_HP = 0.3;
export const RESPAWN_SHIELD = 5;
export type KoCause = 'mob' | 'boss' | 'fauna' | 'drown' | 'native' | 'other';
export interface DownRec {
  x: number;
  z: number;
  cause: KoCause;
  /** Knock-outs so far for this player (stats; never a penalty). */
  n: number;
}

type KState = ReturnType<typeof ensureCombat> & { downs?: Record<string, DownRec>; shield?: Record<string, number> };
const ks = (state: GameState) => ensureCombat(state) as KState;

export function downs(state: GameState): Record<string, DownRec> {
  return (ks(state).downs ??= {});
}

/** May this command turn Family off? Rooms (playerId given) are gated by the server and `validateForPlayer`. */
export function hardcoreGate(state: GameState, playerId?: string): boolean {
  if (playerId !== undefined) return true;
  const par = state.parental;
  return par.profile === 'adult' && !!par.hardcoreUnlocked && state.player.id !== 'jacqueline';
}

/**
 * L15 (owner queue, K7 rules): a child → adult profile switch needs the adult PIN, unlocked within the last 5 minutes
 * (`unlockPin`; the parental panel has the PIN field). Switching to child is always allowed and drops the Hardcore
 * unlock (a child never plays Hardcore). `now` comes from the caller (no clocks in combat code, audit A).
 */
export function profileGate(state: GameState, to: 'child' | 'adult', now: number): boolean {
  const par = state.parental;
  if (to === 'child') {
    par.hardcoreUnlocked = false;
    return true;
  }
  return par.profile === 'adult' || now <= par.pinOkUntil;
}

/** L15: changing an existing PIN needs that PIN first (a child cannot overwrite it); the first PIN can be set freely. */
export function pinChangeGate(state: GameState, now: number): boolean {
  return !state.parental.pinHash || now <= state.parental.pinOkUntil;
}

/** PvE only for now: no player ever damages another player (friendly fire off, PvP not live). */
export function canHurtPlayer(_attacker: string, _target: string): boolean {
  return false;
}

export function shielded(state: GameState, pid: string): boolean {
  return ((state.combat as KState | undefined)?.shield?.[pid] ?? 0) > 0;
}

const offline = (state: GameState, pid: string) => state.players?.[pid]?.online === false;

/**
 * Health reached 0 in Hardcore: wake at camp with 30 % health, keep every item, remember the spot, short shield.
 * `pos` / `vitals` are the member's own objects (active player or a slice). Returns false for an offline member.
 */
export function knockOut(
  state: GameState,
  pid: string,
  pos: Vec3,
  vitals: GameState['vitals'],
  cause: KoCause,
  heightAt: (x: number, z: number) => number,
  events: GameEvent[],
  toastKey = 'toast.knocked_out',
): boolean {
  if (offline(state, pid) || isToddler(state, pid)) { // K13: a toddler is never knocked out (defence in depth: never a target)
    vitals.hp = Math.max(vitals.hp, 1);
    return false;
  }
  const d = downs(state);
  d[pid] = { x: pos.x, z: pos.z, cause, n: (d[pid]?.n ?? 0) + 1 };
  vitals.hp = Math.max(1, vitals.maxHp * KO_HP);
  // ==== GROK:spawnBed begin ====
  const wake = respawnAt(state);
  pos.x = wake.x;
  pos.z = wake.z;
  pos.y = heightAt(pos.x, pos.z) + 1;
  // ==== GROK:spawnBed end ====
  (ks(state).shield ??= {})[pid] = RESPAWN_SHIELD;
  events.push({ type: 'toast', key: toastKey, pid });
  events.push({ type: 'fx', name: `ko:${cause}`, x: d[pid]!.x, y: heightAt(d[pid]!.x, d[pid]!.z) + 1, z: d[pid]!.z });
  return true;
}

/** Note a knock-out that another module already handled (create-game's own camp respawn): spot + shield. */
export function noteKnockOut(state: GameState, pid: string, x: number, z: number, cause: KoCause): void {
  const d = downs(state);
  d[pid] = { x, z, cause, n: (d[pid]?.n ?? 0) + 1 };
  (ks(state).shield ??= {})[pid] = RESPAWN_SHIELD;
}

export function tickHardcore(state: GameState, dt: number): void {
  const sh = (state.combat as KState | undefined)?.shield;
  if (!sh) return;
  for (const id of Object.keys(sh)) {
    sh[id]! -= dt;
    if (sh[id]! <= 0) delete sh[id];
  }
}
