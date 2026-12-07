/**
 * TF_TEST only (node-server `/tf-test/boss`, one COMBAT line there): CQ4 two-phone e2e helpers for a live room.
 * - `bar=N` sets the live boss's bar (so a party fight can be finished in a few real taps instead of 3000 hp of them);
 * - always answers what the room knows about that boss and the party rewards: the boss (mode, bar), the arena record
 *   (finishes), and per member: online, coins, boss-gear rows in the bag (crafted by nobody, `by` = the member) and owned
 *   boss piles on the ground. The e2e checks with it that a finish pays every member exactly once across a drop-out.
 * Never reachable in production (node-server only calls it when TF_TEST=1).
 */
import type { GameState, InvStack } from '../../shared/types.ts';
import { bossesOf } from '../../shared/combat/bosses.ts';
import { arenaRecords } from '../../shared/combat/arenas.ts';

export interface BossProbe {
  ok: boolean;
  boss: { uid: string; mode: string; bar: number; barMax: number } | null;
  wins: number;
  members: Record<string, { online: boolean; coins: number; gear: number; piles: number; items: number }>;
}

const bagOf = (st: GameState, id: string): InvStack[] => (id === st.activeId ? st.inventory : st.slices?.[id]?.inventory) ?? [];
const coinsOf = (st: GameState, id: string): number => (id === st.activeId ? st.coins : st.slices?.[id]?.coins) ?? 0;

export function testBoss(st: GameState, q: URLSearchParams): BossProbe {
  const id = q.get('boss') ?? 'boss_tinnik';
  const b = bossesOf(st).find((x) => x.id === id) ?? null;
  if (b && q.has('bar') && Number.isFinite(+q.get('bar')!) && b.mode !== 'calmed' && b.mode !== 'defeated') b.bar = Math.max(1, +q.get('bar')!);
  const members: BossProbe['members'] = {};
  for (const pid of Object.keys(st.players ?? {})) {
    const bag = bagOf(st, pid);
    members[pid] = {
      online: st.players[pid]?.online !== false,
      coins: coinsOf(st, pid),
      gear: bag.filter((r) => r.uid && r.by === pid && r.g !== undefined).length,
      piles: (st.drops ?? []).filter((d) => d.id.startsWith('bp') && (d as { own?: string }).own === pid).length,
      items: bag.reduce((n, r) => n + (r.qty ?? 0), 0),
    };
  }
  return { ok: true, boss: b && { uid: b.uid, mode: b.mode, bar: b.bar, barMax: b.barMax }, wins: arenaRecords(st)[id]?.wins ?? 0, members };
}
