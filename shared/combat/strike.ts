/**
 * B1 stage 2b — Hardcore melee (command `strike`) and the ranged entry for bows / crossbows.
 * Family and Classic never harm anyone: a strike there only shows the "family safe" toast. No gunpowder, no firearms.
 *
 * A swing hits the nearest mob or boss within 2.6 m (bosses: + their size) in a 120° arc in front of the player,
 * at most once per 0.6 s per player. Damage = the tool's melee value (create-game playerMeleeDamage) × a level
 * factor taken only from levelStats() (ITEMS lane owns progression; we only read it) × the weapon grade (CQ3, gear-grade.ts).
 */
import type { GameState } from '../types.ts';
import { levelStats } from '../balance.ts';
import { BOSS_DEFS, hurtBoss, type BossState } from './bosses.ts';
import { ensureCombat, hitMobAt, hurtMob, type CombatEnv, type MobState } from './mobs.ts';
import { gentle } from './rules.ts';
import { heldGradeMul } from './gear-grade.ts';

export const MELEE_REACH = 2.6;
export const MELEE_COS = Math.cos(Math.PI / 3);
export const MELEE_COOLDOWN = 0.6;

/** Level factor from levelStats only: grows with max stamina (1.0 at level 1). */
export function meleeLevelMul(level: number): number {
  return levelStats(level).maxStamina / levelStats(1).maxStamina;
}

export type StrikeResult = 'family' | 'cooldown' | 'miss' | MobState | BossState;

export function meleeStrike(
  state: GameState,
  pid: string,
  pos: { x: number; y?: number; z: number },
  yaw: number,
  toolDamage: number,
  level: number,
  env: CombatEnv,
): StrikeResult {
  if (gentle(state)) {
    env.events.push({ type: 'toast', key: 'toast.family_safe', pid });
    return 'family';
  }
  const c = ensureCombat(state) as ReturnType<typeof ensureCombat> & { swing?: Record<string, number> };
  const swing = (c.swing ??= {});
  const now = state.simTime ?? 0;
  if (swing[pid] !== undefined && now - swing[pid]! < MELEE_COOLDOWN) return 'cooldown';
  swing[pid] = now;
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  const inArc = (x: number, z: number, reach: number) => {
    const dx = x - pos.x;
    const dz = z - pos.z;
    const d = Math.hypot(dx, dz);
    return d <= reach && (d < 0.4 || (dx * fx + dz * fz) / d >= MELEE_COS) ? d : Infinity;
  };
  let best: MobState | BossState | null = null;
  let bd = Infinity;
  for (const m of c.mobs) {
    if (m.mode === 'calmed' || m.mode === 'dissolve') continue;
    const d = inArc(m.x, m.z, MELEE_REACH);
    if (d < bd) [best, bd] = [m, d];
  }
  for (const b of c.bosses ?? []) {
    if (b.mode === 'calmed' || b.mode === 'defeated') continue;
    const d = inArc(b.x, b.z, MELEE_REACH + (BOSS_DEFS[b.id]?.height ?? 2) * 0.35);
    if (d < bd) [best, bd] = [b, d];
  }
  env.events.push({ type: 'fx', name: 'swing', x: pos.x, y: (pos.y ?? 0) + 1, z: pos.z, pid });
  if (!best) return 'miss';
  // CQ3: × the held weapon's grade (ITEMS effectMult, ≤ ×1.22); the active member is the striker (create-game withPlayer)
  const amount = toolDamage * meleeLevelMul(level) * (pid === state.activeId ? heldGradeMul(state, state.hotbar[state.hotbarIndex]) : 1);
  if ('phase' in best) hurtBoss(state, best, amount, env, 'melee');
  else hurtMob(state, best, amount, env, 'melee');
  return best;
}

/** Bow / crossbow arrow or bolt reaching (x, y, z): Hardcore only. For the ITEMS lane's ranged weapons. */
export function rangedHit(state: GameState, x: number, y: number, z: number, kind: 'bow' | 'crossbow', env: CombatEnv, amount?: number, radius = 1.6, vtol = 2.2) {
  return hitMobAt(state, x, y, z, kind, env, radius, amount, vtol);
}
