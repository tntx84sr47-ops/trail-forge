import type { GameState } from './types.ts';
import { sanitizeXp, type ProfXp } from './professions.ts';

export const SKILL_BRANCHES = ['builder', 'tracker', 'trader', 'farmer'] as const;
export type SkillBranch = (typeof SKILL_BRANCHES)[number];
/** K7 points per branch; `xp` = I8 profession experience (earned by doing, kept on respec — shared/professions.ts). */
export type SkillRanks = Record<SkillBranch, number> & { xp?: ProfXp };
export const SKILL_MAX_RANK = 5;
export const FAMILY_IDS = ['hero', 'jacqueline'] as const;

export function emptyRanks(): SkillRanks {
  return { builder: 0, tracker: 0, trader: 0, farmer: 0 };
}

export function defaultSkills(): Record<string, SkillRanks> {
  return { hero: emptyRanks(), jacqueline: emptyRanks() };
}

export function sanitizeSkills(raw: unknown): Record<string, SkillRanks> {
  const out = defaultSkills();
  if (!raw || typeof raw !== 'object') return out;
  for (const id of Object.keys(out)) {
    const r = (raw as Record<string, Partial<SkillRanks>>)[id];
    if (!r) continue;
    for (const b of SKILL_BRANCHES) {
      const n = Number(r[b]);
      out[id]![b] = Number.isFinite(n) ? Math.max(0, Math.min(SKILL_MAX_RANK, Math.floor(n))) : 0;
    }
    const xp = sanitizeXp((r as { xp?: unknown }).xp);
    if (xp) out[id]!.xp = xp;
  }
  return out;
}

export function ranksOf(state: GameState, id: string): SkillRanks {
  return state.skills[id] ?? emptyRanks();
}

export function spentPoints(r: SkillRanks): number {
  return SKILL_BRANCHES.reduce((n, b) => n + r[b], 0);
}

/** One point per level after the first, but never more than the ranks still learnable (PROGRESSION-2: no unspendable points). */
export function skillPointsFree(state: GameState, id: string): number {
  const spent = spentPoints(ranksOf(state, id));
  const open = SKILL_BRANCHES.length * SKILL_MAX_RANK - spent;
  return Math.max(0, Math.min(open, state.vitals.level - 1 - spent));
}

export interface SkillEffects {
  /** own: extra gather speed (builder) */
  gather: number;
  /** own: sprint/swim stamina drain reduction (tracker) */
  staminaCut: number;
  /** clan: best trader rank prices apply to everyone */
  price: number;
  /** clan: joint build — delivered project materials count extra (sum of builders) */
  project: number;
  /** clan: crops ripen faster (best farmer) */
  farmCut: number;
  /** family stash: two trained family members pool their bags */
  bagSlots: number;
}

export function skillEffects(state: GameState): SkillEffects {
  const me = ranksOf(state, state.player.id);
  const fam = FAMILY_IDS.map((id) => ranksOf(state, id));
  const best = (b: SkillBranch) => Math.max(...fam.map((r) => r[b]));
  const sum = (b: SkillBranch) => fam.reduce((n, r) => n + r[b], 0);
  const trained = fam.filter((r) => spentPoints(r) > 0).length;
  return {
    gather: me.builder * 0.08,
    staminaCut: Math.min(0.5, me.tracker * 0.1),
    price: Math.min(0.3, best('trader') * 0.05),
    project: Math.min(0.75, sum('builder') * 0.1),
    farmCut: Math.min(0.5, best('farmer') * 0.1),
    bagSlots: trained >= 2 ? 4 : 0,
  };
}
