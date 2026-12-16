/**
 * B1 stage 2b — boss arenas: walking into an arena spawns its boss (never twice at once), a finished boss can be
 * met again after REMATCH_SEC (Family: calm it again; Hardcore: fight again). Story-driven bosses (boss_il) are skipped:
 * shared/story.ts owns them. Positions come from data/arenas.json (copied from data/world-map.json bossArenas).
 */
import type { GameState } from '../types.ts';
import { ensureCombat, playersOf, type CombatEnv } from './mobs.ts';
import { BOSS_DEFS, PARTY_GRACE_SEC, bossesOf, partyRescale, spawnBoss } from './bosses.ts';
import { gentle } from './rules.ts';

import { V1_PROVIDER, spawnProvider, type ArenaDef } from './spawn-provider.ts';
import { BOSS_GEAR_POOLS, bossReward, grantBossReward } from '../loot.ts';
import { jobRoll } from '../quality.ts';
import { dropBossPile, keepBossPiles } from './boss-pile.ts';
import type { GameEvent } from '../types.ts';
import { noteFinish, twistFor } from './rematch-twist.ts';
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
  /** CQ4-7: fastest finish (s, combat clock), saved. */
  best?: number;
  /** CQ4-7: combat clock when the live boss arrived (not saved: a fight does not survive a restart). */
  t0?: number;
  /** FIGHT-SITES-KID (S-5268506): who in the family took part in a finish, first finishers first (max BY_MAX, saved). */
  by?: string[];
}

/** FIGHT-SITES-KID: names kept on a lair card. */
export const BY_MAX = 6;

/** Add the members of this finish to `by` (no repeats, the earliest kept, max BY_MAX). */
export function addFinishers(prev: readonly string[] | undefined, now: readonly string[]): string[] {
  const out = [...(prev ?? [])];
  for (const id of now) if (out.length < BY_MAX && !out.includes(id)) out.push(id);
  return out;
}

export function arenaRecords(state: GameState): Record<string, ArenaRecord> {
  const c = ensureCombat(state) as ReturnType<typeof ensureCombat> & { arenas?: Record<string, ArenaRecord>; clock?: number };
  return (c.arenas ??= {});
}

/** CQ4: members who took part in the live fight of each arena (not saved: a fight does not survive a restart). */
const parts = (state: GameState): Record<string, string[]> =>
  ((ensureCombat(state) as ReturnType<typeof ensureCombat> & { part?: Record<string, string[]> }).part ??= {});
const partOf = (state: GameState, id: string): readonly string[] => parts(state)[id] ?? [];
/** CQ4-5: rewards paid to a member who was away, told on their return (not saved: a server restart drops the note, never the reward). */
export const AWAY_NOTE_SEC = 3;
const awayNotes = (state: GameState): Record<string, { wait: number; ev: GameEvent[] }> =>
  ((ensureCombat(state) as ReturnType<typeof ensureCombat> & { away?: Record<string, { wait: number; ev: GameEvent[] }> }).away ??= {});
/** Deliver the notes of members who are back online, a few seconds after their return (the phone is ready by then). */
function tellReturned(state: GameState, dt: number, players: readonly { id: string }[], env: CombatEnv): void {
  const notes = awayNotes(state);
  for (const p of players) {
    const n = notes[p.id];
    if (!n || (n.wait -= dt) > 0) continue;
    for (const e of n.ev) env.events.push(e);
    delete notes[p.id];
  }
}
const inArena = (pos: { x: number; z: number }, a: ArenaDef) => Math.hypot(pos.x - a.x, pos.z - a.z) <= a.radius + ARENA_TRIGGER_MARGIN;

export function tickArenas(state: GameState, dt: number, env: CombatEnv): void {
  const c = ensureCombat(state) as ReturnType<typeof ensureCombat> & { clock?: number };
  c.clock = (c.clock ?? 0) + dt;
  const rec = arenaRecords(state);
  keepBossPiles(state, env.events); // LEAD P0-2: boss loot on the ground waits for its player; S-12097b3 released after the owner is offline 10 min
  const live = bossesOf(state);
  const players = playersOf(state);
  tellReturned(state, dt, players, env);
  for (const a of spawnProvider().arenas(state)) {
    if (a.driver === 'story' || !BOSS_DEFS[a.id] || BOSS_DEFS[a.id]!.driver === 'story') continue;
    if ((c as { holds?: Record<string, true> }).holds?.[a.id]) continue; // K4: a dungeon run holds its boss until the boss room
    const r = (rec[a.id] ??= { wins: 0 });
    const present = live.find((b) => b.id === a.id);
    if (present) {
      if ((present.mode === 'calmed' || present.mode === 'defeated') && r.doneAt === undefined) {
        r.doneAt = c.clock;
        r.wins++;
        // CQ4-7: the finish time against the arena's best (a boss that arrived before a reload has no start: no time)
        if (r.t0 !== undefined) env.events.push({ type: 'boss', name: 'time', uid: present.uid, boss: a.id, x: present.x, z: present.z, yaw: present.yaw, ...noteFinish(r, c.clock - r.t0) });
        delete r.t0;
        r.by = addFinishers(r.by, partOf(state, a.id).length ? partOf(state, a.id) : players.filter((p) => inArena(p.pos, a)).map((p) => p.id)); // FIGHT-SITES-KID: who calmed it
        payBoss(state, a, r.wins - 1, players, env, present, partOf(state, a.id)); // OD-1: loot every finish; coins on rematches (first: via its quest)
        delete parts(state)[a.id];
      } else if (r.doneAt === undefined) {
        // CQ4: who took part (inside the arena while the boss was up) — a member who drops offline mid-fight still gets
        // the reward of this finish, into their sleeping slice
        const set = (parts(state)[a.id] ??= []);
        for (const p of players) if (inArena(p.pos, a) && !set.includes(p.id)) set.push(p.id);
        // K16: members who arrive in the first seconds still count for the bar (Hardcore fights only; only ever up)
        if (present.pt !== undefined && r.t0 !== undefined && c.clock - r.t0 <= PARTY_GRACE_SEC && !gentle(state)) {
          const n = players.filter((p) => inArena(p.pos, a)).length;
          if (n > present.pt) {
            const nb = partyRescale(present.bar, present.barMax, present.pt, n);
            present.bar = nb.bar;
            present.barMax = nb.barMax;
            present.pt = nb.party;
          }
        }
      }
      continue;
    }
    if (r.doneAt !== undefined && c.clock - r.doneAt < REMATCH_SEC) continue;
    const inside = players.filter((p) => Math.hypot(p.pos.x - a.x, p.pos.z - a.z) <= a.radius + ARENA_TRIGGER_MARGIN).length;
    if (!inside) continue;
    const nb = spawnBoss(state, a.id, a.x, a.z, env, r.wins, inside);
    if (nb) {
      const tw = twistFor(a.id, r.wins); // CQ4-7: rematches rotate a twist (timing only)
      if (tw) nb.tw = tw;
      r.t0 = c.clock;
      r.doneAt = undefined; // K5: bar scales with the party
      delete parts(state)[a.id];
    }
  }
}

/** K10 encounter tier 0..4 from the boss's chapter (its arena's chapter, else its consumer quest "chN_…"). */
export function bossTier(a: ArenaDef): number {
  const q = BOSS_DEFS[a.id]?.quest ?? '';
  const ch = a.chapter ?? (Number(/^ch(\d+)/.exec(q)?.[1]) || 1);
  return Math.max(0, Math.min(4, Math.floor(ch / 4)));
}

/**
 * OD-1 boss loot (owner 2026-12-05; ITEMS `bossReward` / `grantBossReward` in shared/loot.ts own the numbers): every online
 * member inside the arena gets the reward of this finish — materials, a graded gear chance and, on rematches, coins.
 * COMBAT rules on top: the first finish always drops a gear piece from the tier's ITEMS pool (a boss is a trophy) and
 * pays no coins here (its quest step pays them, 80–500); every roll is keyed by the saved finish number (no reroll on
 * reload). Family and Classic get it too: calming a boss is the non-violent way.
 */
function payBoss(state: GameState, a: ArenaDef, index: number, players: ReturnType<typeof playersOf>, env: CombatEnv, at: { x: number; z: number }, took: readonly string[] = []): void {
  const tier = bossTier(a);
  const seed = state.seed ?? 0;
  const reward = bossReward(seed, a.id, index, tier, tier);
  if (index === 0) {
    reward.coins = 0;
    if (!reward.gear) {
      const gp = BOSS_GEAR_POOLS[tier]!;
      reward.gear = { id: gp[Math.floor(jobRoll(seed >>> 0, `firstgear:${a.id}`, 0) * gp.length) % gp.length]!, g: reward.grade };
    }
  }
  // CQ4: a member who took part and is offline now (dropped mid-fight) gets the same reward straight into their sleeping
  // slice (no pile: nobody walks it for them) — once, since the finish is paid once. Online members must still be inside.
  for (const pid of took) {
    if (players.some((p) => p.id === pid) || state.players?.[pid]?.online !== false) continue;
    if (pid !== state.activeId && !state.slices?.[pid]) continue;
    const got: GameEvent[] = [];
    grantBossReward(state, pid, reward, got);
    // CQ4-5: tell them on their return (a toast sent now would reach no phone): the header and the trophy (or coins)
    const best = got.find((e) => e.type === 'toast' && /^toast\.boss_gear_/.test((e as { key: string }).key)) ?? got.find((e) => e.type === 'toast' && (e as { key: string }).key === 'toast.boss_reward');
    awayNotes(state)[pid] = { wait: AWAY_NOTE_SEC, ev: [{ type: 'toast', key: 'toast.boss_away', pid } as GameEvent, ...(best ? [best] : [])] };
  }
  for (const p of players) {
    if (!inArena(p.pos, a)) continue;
    const ev: GameEvent[] = [];
    if (p.id === state.activeId) {
      // LEAD P0-2: this phone's player sees the loot fall out of the boss — materials and gear lie at its spot (walk over to
      // pick up; the gear row never expires), coins go to the purse; the same toasts tell what lies there.
      grantBossReward(state, p.id, { ...reward, items: [], gear: undefined }, ev);
      for (const it of reward.items) ev.push({ type: 'toast', key: 'toast.rematch_reward', args: { item: it.id, qty: it.qty }, pid: p.id } as GameEvent);
      if (reward.gear) ev.push({ type: 'toast', key: `toast.boss_gear_${reward.gear.g}`, args: { item: reward.gear.id }, pid: p.id } as GameEvent);
      dropBossPile(state, p.id, reward, at.x, at.z, env.heightAt, ev, a.id.replace(/^boss_/, ''));
    } else grantBossReward(state, p.id, reward, ev);
    // The phone shows the last two toasts: materials first, then gear, then coins, so coins and gear stay readable.
    // The coin toast reads "for meeting the boss again": not on the first finish (no coins there).
    const isCoins = (e: GameEvent) => e.type === 'toast' && (e as { key: string }).key === 'toast.boss_reward';
    for (const e of ev) if (!isCoins(e)) env.events.push(e);
    if (index > 0) for (const e of ev) if (isCoins(e)) env.events.push(e);
  }
}
