/**
 * B1 stage 2b — boss arenas: walking into an arena spawns its boss (never twice at once), a finished boss can be
 * met again after REMATCH_SEC (Family: calm it again; Hardcore: fight again). Story-driven bosses (boss_il) are skipped:
 * shared/story.ts owns them. Positions come from data/arenas.json (copied from data/world-map.json bossArenas).
 */
import type { GameState } from '../types.ts';
import { ensureCombat, playersOf, type CombatEnv } from './mobs.ts';
import { BOSS_DEFS, bossesOf, spawnBoss } from './bosses.ts';

import { V1_PROVIDER, spawnProvider, type ArenaDef } from './spawn-provider.ts';
import { rematchMaterials } from '../loot.ts';
import { addItem } from '../inventory.ts';
import type { ItemId } from '../data.ts';
export type { ArenaDef };
/** v1 arena table (tests / tools); the live game reads spawnProvider().arenas(state). */
export const ARENAS: readonly ArenaDef[] = V1_PROVIDER.arenas({} as GameState);
export const ARENA_TRIGGER_MARGIN = 14;
export const REMATCH_SEC = 300;

export interface ArenaRecord {
  /** Combat clock (s) at which the last fight there ended; undefined while never finished. */
  doneAt?: number;
  /** How many times it was finished. */
  wins: number;
}

export function arenaRecords(state: GameState): Record<string, ArenaRecord> {
  const c = ensureCombat(state) as ReturnType<typeof ensureCombat> & { arenas?: Record<string, ArenaRecord>; clock?: number };
  return (c.arenas ??= {});
}

export function tickArenas(state: GameState, dt: number, env: CombatEnv): void {
  const c = ensureCombat(state) as ReturnType<typeof ensureCombat> & { clock?: number };
  c.clock = (c.clock ?? 0) + dt;
  const rec = arenaRecords(state);
  const live = bossesOf(state);
  const players = playersOf(state);
  for (const a of spawnProvider().arenas(state)) {
    if (a.driver === 'story' || !BOSS_DEFS[a.id] || BOSS_DEFS[a.id]!.driver === 'story') continue;
    if ((c as { holds?: Record<string, true> }).holds?.[a.id]) continue; // K4: a dungeon run holds its boss until the boss room
    const r = (rec[a.id] ??= { wins: 0 });
    const present = live.find((b) => b.id === a.id);
    if (present) {
      if ((present.mode === 'calmed' || present.mode === 'defeated') && r.doneAt === undefined) {
        r.doneAt = c.clock;
        r.wins++;
        if (r.wins >= 2) payRematch(state, a, r.wins - 2, players, env); // K10: the first finish pays through its quest only
      }
      continue;
    }
    if (r.doneAt !== undefined && c.clock - r.doneAt < REMATCH_SEC) continue;
    const inside = players.filter((p) => Math.hypot(p.pos.x - a.x, p.pos.z - a.z) <= a.radius + ARENA_TRIGGER_MARGIN).length;
    if (!inside) continue;
    if (spawnBoss(state, a.id, a.x, a.z, env, r.wins, inside)) r.doneAt = undefined; // K5: bar scales with the party
  }
}

/** K10 encounter tier 0..4 from the boss's chapter (its arena's chapter, else its consumer quest "chN_…"). */
export function bossTier(a: ArenaDef): number {
  const q = BOSS_DEFS[a.id]?.quest ?? '';
  const ch = a.chapter ?? (Number(/^ch(\d+)/.exec(q)?.[1]) || 1);
  return Math.max(0, Math.min(4, Math.floor(ch / 4)));
}

/**
 * K10 rematch reward (ITEMS I11 shared/loot.ts): every online member inside the arena when the boss is calmed / defeated
 * again gets one plain material (no coins, no gear). The roll is keyed by the saved rematch number, so reloading a save
 * and fighting again gives the same result (no reroll by reloading); REMATCH_SEC already limits how often it pays.
 * Family and Classic get it too: calming a boss is the non-violent way.
 */
function payRematch(state: GameState, a: ArenaDef, index: number, players: ReturnType<typeof playersOf>, env: CombatEnv): void {
  const tier = bossTier(a);
  const reward = rematchMaterials(state.seed ?? 0, a.id, index, tier, tier);
  for (const p of players) {
    if (Math.hypot(p.pos.x - a.x, p.pos.z - a.z) > a.radius + ARENA_TRIGGER_MARGIN) continue;
    const inv = p.id === state.activeId ? state.inventory : state.slices?.[p.id]?.inventory;
    if (!inv) continue;
    for (const it of reward.items) {
      addItem(inv, it.id as ItemId, it.qty);
      env.events.push({ type: 'toast', key: 'toast.rematch_reward', args: { item: it.id, qty: it.qty }, pid: p.id });
    }
  }
}
