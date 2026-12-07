/**
 * COMBAT CQ3-3 — melee tool roles (Hardcore only: Family / Classic never swing at anyone, strike.ts).
 * Before: every tool swung the same (0.6 s, 2.6 m, 120°); only the damage number differed. Now each tool has a job,
 * and no tool out-damages today's axe per second (18 / 0.6 s = 30): a role is a choice, not an upgrade.
 * - axe    cleave: the swing also catches a second creature in the arc for half the hit (packs).
 * - pick   pierce: reaches 3 m in a narrow 60° line; ×1.5 against stone and shell — cave creatures and the rock golem.
 * - hammer stun:   a blow on a creature that is winding up knocks the wind-up out (0.8 s stagger). Against a fighting
 *                  boss (CQ3-4) blows build poise: POISE_HITS in a row (gaps < POISE_GAP s) knock it into its own stagger
 *                  (everyone hits ×staggerMul for staggerSec), then POISE_CD s before poise builds again.
 * - sickle quick:  0.4 s, wide 150°, short 2.4 m, a lighter hit (×0.8).
 * Anything else (lasso, sling, bare hands, a broken tool): the plain swing.
 * Damage per tool stays in create-game playerMeleeDamage (mirrored in weapon-info MELEE_TOOL).
 */
export type MeleeRoleId = 'plain' | 'cleave' | 'pierce' | 'stun' | 'quick';
export interface MeleeRole {
  role: MeleeRoleId;
  /** Seconds between swings. */
  pace: number;
  /** Reach in metres. */
  reach: number;
  /** Full arc in degrees. */
  arc: number;
  /** × the tool's damage per hit. */
  mul: number;
}

export const PLAIN_ROLE: MeleeRole = { role: 'plain', pace: 0.6, reach: 2.6, arc: 120, mul: 1 };
export const MELEE_ROLES: Readonly<Record<string, MeleeRole>> = {
  axe: { role: 'cleave', pace: 0.6, reach: 2.6, arc: 120, mul: 1 },
  pick: { role: 'pierce', pace: 0.6, reach: 3.0, arc: 60, mul: 1 },
  hammer: { role: 'stun', pace: 0.7, reach: 2.4, arc: 120, mul: 1.17 },
  sickle: { role: 'quick', pace: 0.4, reach: 2.4, arc: 150, mul: 0.8 },
};
/** Cleave: the second creature in the arc takes this share of the hit. */
export const CLEAVE_SHARE = 0.5;
/** Pierce: × against stone and shell. */
export const PIERCE_MUL = 1.5;
/** Mob kinds and bosses a pick pierces (stone, shell). */
export const PIERCE_MOB_KINDS: readonly string[] = ['cave'];
export const PIERCE_BOSSES: readonly string[] = ['boss_artel_golem', 'boss_hermit_crab'];
/** CQ3-4 poise break: hammer blows in a row on a boss, the longest gap between them (s), and the rest after a break (s). */
export const POISE_HITS = 6;
export const POISE_GAP = 4;
export const POISE_CD = 6;
/** Stun: a wind-up knocked out leaves the creature staggered this long (s). */
export const STUN_SEC = 0.8;

/** The role of the held tool (null / unknown = plain). */
export const meleeRoleOf = (tool: string | null | undefined): MeleeRole => (tool && MELEE_ROLES[tool]) || PLAIN_ROLE;
