/**
 * B1 stage 2b — boss arenas: walking into an arena spawns its boss (never twice at once), a finished boss can be
 * met again after REMATCH_SEC (Family: calm it again; Hardcore: fight again). Story-driven bosses (boss_il) are skipped:
 * shared/story.ts owns them. Positions come from data/arenas.json (copied from data/world-map.json bossArenas).
 */
import type { GameState } from '../types.ts';
import { ensureCombat, playersOf, type CombatEnv } from './mobs.ts';
import { BOSS_DEFS, bossesOf, spawnBoss } from './bosses.ts';

import { V1_PROVIDER, spawnProvider, type ArenaDef } from './spawn-provider.ts';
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
      }
      continue;
    }
    if (r.doneAt !== undefined && c.clock - r.doneAt < REMATCH_SEC) continue;
    const inside = players.filter((p) => Math.hypot(p.pos.x - a.x, p.pos.z - a.z) <= a.radius + ARENA_TRIGGER_MARGIN).length;
    if (!inside) continue;
    if (spawnBoss(state, a.id, a.x, a.z, env, r.wins, inside)) r.doneAt = undefined; // K5: bar scales with the party
  }
}
