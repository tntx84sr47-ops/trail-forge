/**
 * B1 stage 2b — Hardcore melee (command `strike`) and the ranged entry for bows / crossbows.
 * Family and Classic never harm anyone: a strike there only shows the "family safe" toast. No gunpowder, no firearms.
 *
 * A swing hits the nearest mob or boss within 2.6 m (bosses: + their size) in a 120° arc in front of the player,
 * at most once per 0.6 s per player. Damage = the tool's melee value (create-game playerMeleeDamage) × a level
 * factor taken only from levelStats() (ITEMS lane owns progression; we only read it) × the weapon grade (CQ3, gear-grade.ts).
 * CQ3-3: the held tool's role (weapon-roles.ts) sets pace, reach and arc and adds its job: axe cleave, pick pierce,
 * hammer stun, sickle quick. MELEE_REACH / MELEE_COOLDOWN below are the plain swing (bare hands, lasso, sling…).
 */
import type { GameState } from '../types.ts';
import { levelStats } from '../balance.ts';
import { BOSS_DEFS, breakBoss, hurtBoss, type BossState } from './bosses.ts';
import { MOB_DEFS, ensureCombat, hitMobAt, hurtMob, setMode, type CombatEnv, type MobState } from './mobs.ts';
import { gentle } from './rules.ts';
import { heldGradeMul } from './gear-grade.ts';
import { CLEAVE_SHARE, PIERCE_BOSSES, PIERCE_MOB_KINDS, PIERCE_MUL, POISE_CD, POISE_GAP, POISE_HITS, STUN_SEC, meleeRoleOf } from './weapon-roles.ts';

export const MELEE_REACH = 2.6;
export const MELEE_COS = Math.cos(Math.PI / 3);
export const MELEE_COOLDOWN = 0.6;
/** create-game playerMeleeDamage for bare hands / a broken tool (swings plain). */
export const MELEE_BARE_DAMAGE = 6;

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
  // CQ3-3: the active member is the striker (create-game withPlayer); a broken tool swings as bare hands (plain)
  const tool = pid === state.activeId ? state.hotbar[state.hotbarIndex] : null;
  const role = meleeRoleOf(toolDamage === MELEE_BARE_DAMAGE ? null : tool);
  if (swing[pid] !== undefined && now - swing[pid]! < role.pace - 1e-9) return 'cooldown';
  swing[pid] = now;
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  const cos = Math.cos(((role.arc / 2) * Math.PI) / 180);
  const inArc = (x: number, z: number, reach: number) => {
    const dx = x - pos.x;
    const dz = z - pos.z;
    const d = Math.hypot(dx, dz);
    return d <= reach && (d < 0.4 || (dx * fx + dz * fz) / d >= cos - 1e-9) ? d : Infinity;
  };
  const hits: { t: MobState | BossState; d: number }[] = [];
  for (const m of c.mobs) {
    if (m.mode === 'calmed' || m.mode === 'dissolve') continue;
    const d = inArc(m.x, m.z, role.reach);
    if (d < Infinity) hits.push({ t: m, d });
  }
  for (const b of c.bosses ?? []) {
    if (b.mode === 'calmed' || b.mode === 'defeated') continue;
    const d = inArc(b.x, b.z, role.reach + (BOSS_DEFS[b.id]?.height ?? 2) * 0.35);
    if (d < Infinity) hits.push({ t: b, d });
  }
  hits.sort((a, b) => a.d - b.d);
  env.events.push({ type: 'fx', name: 'swing', x: pos.x, y: (pos.y ?? 0) + 1, z: pos.z, pid });
  const best = hits[0]?.t ?? null;
  if (!best) return 'miss';
  // CQ3: × the held weapon's grade (ITEMS effectMult, ≤ ×1.22)
  const amount = toolDamage * meleeLevelMul(level) * role.mul * (tool ? heldGradeMul(state, tool) : 1);
  const pierced = (t: MobState | BossState) =>
    role.role === 'pierce' && ('phase' in t ? PIERCE_BOSSES.includes(t.id) : PIERCE_MOB_KINDS.includes(MOB_DEFS[t.id]?.kind ?? '')) ? PIERCE_MUL : 1;
  const hit = (t: MobState | BossState, a: number) => {
    const i0 = env.events.length;
    if ('phase' in t) hurtBoss(state, t, a, env, 'melee');
    else hurtMob(state, t, a, env, 'melee');
    // K5: the hit carries the weapon class and the striker, so each phone can give the blow its own weight (feel.ts)
    for (let i = i0; i < env.events.length; i++) {
      const e = env.events[i] as { name?: string; role?: string; pid?: string };
      if (e.name === 'hit') Object.assign(e, { role: role.role, pid });
    }
  };
  const winding = !('phase' in best) && best.mode === 'telegraph';
  hit(best, amount * pierced(best));
  // stun: a hammer blow knocks a creature's wind-up out (bosses shrug it off)
  if (role.role === 'stun' && winding && !('phase' in best) && best.mode === 'telegraph') {
    setMode(best, 'stagger');
    best.t = 1.6 - STUN_SEC;
    env.events.push({ type: 'mob', name: 'interrupt', uid: best.uid, mob: best.id, x: best.x, z: best.z, yaw: best.yaw, pid } as never);
  }
  // CQ3-4 poise: hammer blows in a row knock a fighting boss into its stagger, then it steadies itself for POISE_CD
  if (role.role === 'stun' && 'phase' in best && best.mode !== 'stagger') {
    const p = (best.poise ??= { n: 0, at: -1e9, cd: -1e9 });
    if (now >= p.cd) {
      p.n = now - p.at <= POISE_GAP ? p.n + 1 : 1;
      p.at = now;
      if (p.n >= POISE_HITS && breakBoss(best, env)) {
        p.n = 0;
        p.cd = now + POISE_CD;
      }
    }
  }
  // cleave: the axe also catches the next creature in the arc for half the hit
  if (role.role === 'cleave' && hits[1]) hit(hits[1].t, amount * CLEAVE_SHARE);
  return best;
}

/** Bow / crossbow arrow or bolt reaching (x, y, z): Hardcore only. For the ITEMS lane's ranged weapons. */
export function rangedHit(state: GameState, x: number, y: number, z: number, kind: 'bow' | 'crossbow', env: CombatEnv, amount?: number, radius = 1.6, vtol = 2.2) {
  return hitMobAt(state, x, y, z, kind, env, radius, amount, vtol);
}
