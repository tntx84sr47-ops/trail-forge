/**
 * G150: ArcheAge-like mount rules (Lilyut horse slice).
 * Summon/call, Follow/Stay while on foot, Dash while riding, AA-ish speed.
 * Family game: no mount death / PvP — skills are travel-focused.
 *
 * Refs (behaviour only, no IP): ArcheAge mount Dash +50%/5s CD30; Follow modes;
 * ride ~9 m/s, pack slows hard; whistle/summon then mount nearby.
 */
import type { GameState, HorseState } from './types.ts';
import { HORSE_CALL_MAX } from './travel.ts';
import { packSpeedMul } from './market.ts';

export type HorseFollowMode = 'follow' | 'stay';

/** Tuned so walk ~3.8 → ride ~9 m/s like AA horse (9/3.8 ≈ 2.37). */
export const AA_HORSE = {
  mountRange: 4,
  callMax: HORSE_CALL_MAX,
  followStart: 8,
  followStop: 2.6,
  followSpeed: 6.2,
  rideMul: 2.35,
  dashMul: 1.5,
  dashSec: 5,
  dashCd: 30,
} as const;

export function ensureHorseAa(h: HorseState): void {
  if (h.follow !== 'follow' && h.follow !== 'stay') h.follow = 'follow';
  if (typeof h.dashT !== 'number') h.dashT = 0;
  if (typeof h.dashCd !== 'number') h.dashCd = 0;
  if (typeof h.summoned !== 'boolean') h.summoned = true;
  if (!h.name) h.name = '';
}

export function tamedHorse(state: GameState): HorseState | undefined {
  return state.horses.find((h) => h.tamed);
}

export function riddenHorse(state: GameState): HorseState | undefined {
  return state.horses.find((h) => h.mounted) ?? (state.player.mounted ? state.horses.find((h) => h.tamed) : undefined);
}

/** Multiplier applied on top of the walk base when mounted (includes active Dash). */
export function aaRideMul(state: GameState): number {
  if (!state.player.mounted) return 1;
  const h = riddenHorse(state);
  if (!h) return AA_HORSE.rideMul;
  ensureHorseAa(h);
  const dash = (h.dashT ?? 0) > 0 ? AA_HORSE.dashMul : 1;
  return AA_HORSE.rideMul * dash;
}

export function canHorseDash(state: GameState): { ok: boolean; reason?: 'dismounted' | 'cd' | 'pack' | 'no_horse' } {
  const h = riddenHorse(state);
  if (!state.player.mounted || !h) return { ok: false, reason: 'dismounted' };
  ensureHorseAa(h);
  if ((h.dashCd ?? 0) > 0.05) return { ok: false, reason: 'cd' };
  // ArcheAge: Dash blocked while carrying a trade pack
  if (packSpeedMul(state) < 0.99) return { ok: false, reason: 'pack' };
  return { ok: true };
}

export function startHorseDash(state: GameState): boolean {
  const gate = canHorseDash(state);
  if (!gate.ok) return false;
  const h = riddenHorse(state)!;
  ensureHorseAa(h);
  h.dashT = AA_HORSE.dashSec;
  h.dashCd = AA_HORSE.dashCd;
  return true;
}

/**
 * Tick dash timers + Follow mode (ArcheAge pet follow while you walk).
 * Call once per host frame after player move.
 */
export function tickHorseAa(
  state: GameState,
  dt: number,
  heightAt: (x: number, z: number) => number,
): void {
  const p = state.player.position;
  for (const h of state.horses) {
    if (!h.tamed) continue;
    ensureHorseAa(h);
    h.dashT = Math.max(0, (h.dashT ?? 0) - dt);
    h.dashCd = Math.max(0, (h.dashCd ?? 0) - dt);
    if (!h.summoned) continue;
    if (h.mounted || state.player.mounted) continue;
    if (h.follow !== 'follow') continue;
    const dx = p.x - h.x;
    const dz = p.z - h.z;
    const d = Math.hypot(dx, dz);
    if (d < AA_HORSE.followStop) continue;
    if (d > AA_HORSE.callMax) continue; // too far — wait for whistle
    if (d < AA_HORSE.followStart && d < AA_HORSE.followStop + 0.4) continue;
    const step = Math.min(AA_HORSE.followSpeed * dt, d - AA_HORSE.followStop);
    if (step <= 0) continue;
    h.x += (dx / d) * step;
    h.z += (dz / d) * step;
    h.y = heightAt(h.x, h.z);
    h.yaw = Math.atan2(dx, dz);
  }
}

export function summonHorseNear(
  state: GameState,
  heightAt: (x: number, z: number) => number,
): HorseState | null {
  const h = tamedHorse(state);
  if (!h) return null;
  ensureHorseAa(h);
  const p = state.player.position;
  if (Math.hypot(h.x - p.x, h.z - p.z) > AA_HORSE.callMax && h.summoned) {
    // already summoned but too far — still refuse like whistle range
    return null;
  }
  h.summoned = true;
  h.follow = h.follow === 'stay' ? 'stay' : 'follow';
  h.x = p.x + Math.sin(state.player.yaw) * 2.6;
  h.z = p.z + Math.cos(state.player.yaw) * 2.6;
  h.y = heightAt(h.x, h.z);
  h.yaw = state.player.yaw + Math.PI;
  return h;
}
