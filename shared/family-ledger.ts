/**
 * ITEMS I-D5 — family ledger: where the family's coins and things are, per member and in total (read-only).
 *
 * Per member: coins in hand, the bag (plain units + unique gear pieces), what waits in their boxes across the villages
 * (units + coins), what is held in escrow (goods on sale, coins for buy orders / requests, freight pay posted), running
 * workshop jobs, and the saddlebag (active member only: the horse is theirs). Built on storageView, so it shows exactly
 * what «My storage» shows each member — nothing new is stored. Offline members are listed too (their slice).
 */
import type { GameState, InvStack } from './types.ts';
import { acct } from './market.ts';
import { storageView } from './storage-view.ts';

export interface LedgerRow {
  pid: string;
  me: boolean;
  child: boolean;
  online: boolean;
  /** Coins in hand. */
  coins: number;
  /** Plain units in the bag. */
  bag: number;
  /** Unique pieces (graded gear, tools) in the bag. */
  gear: number;
  /** Units / coins waiting in this member's boxes across the villages. */
  boxes: number;
  boxCoins: number;
  /** Goods on sale (units) and coins held for buys + freight pay posted. */
  onSale: number;
  held: number;
  jobs: number;
  /** Units in the saddlebag (null = not known for this member: the horse belongs to the active member). */
  saddlebag: number | null;
  /** Coins that are this member's wherever they are: hand + boxes + held. */
  worth: number;
}
export interface FamilyLedger {
  rows: LedgerRow[];
  total: Omit<LedgerRow, 'pid' | 'me' | 'child' | 'online' | 'saddlebag'> & { saddlebag: number };
}

const isPlain = (r: InvStack) => r.uid === undefined;

export function familyLedger(state: GameState): FamilyLedger {
  const ids = Object.keys(state.players ?? {});
  if (!ids.includes(state.activeId)) ids.unshift(state.activeId);
  const rows: LedgerRow[] = [];
  for (const pid of ids) {
    const a = acct(state, pid);
    if (!a) continue;
    const meta = state.players?.[pid];
    const v = storageView(state, pid);
    const inv = (a.inventory ?? []) as InvStack[];
    const held = v.villages.reduce((s, r) => s + r.buying.reduce((x, o) => x + o.coins, 0), 0) + v.freight.filter((f) => f.role === 'posted').reduce((s, f) => s + f.pay, 0);
    const coins = Math.floor(a.coins ?? 0);
    rows.push({
      pid,
      me: pid === state.activeId,
      child: meta?.profile === 'child',
      online: meta?.online ?? pid === state.activeId,
      coins,
      bag: inv.filter(isPlain).reduce((s, r) => s + r.qty, 0),
      gear: inv.filter((r) => !isPlain(r)).length,
      boxes: v.totals.waiting,
      boxCoins: v.totals.coins,
      onSale: v.villages.reduce((s, r) => s + r.onSale.reduce((x, o) => x + o.qty, 0), 0),
      held,
      jobs: v.totals.jobs,
      saddlebag: v.saddlebag ? v.saddlebag.items.reduce((s, x) => s + x.qty, 0) : pid === state.activeId ? 0 : null,
      worth: coins + v.totals.coins + held,
    });
  }
  const sum = (k: 'coins' | 'bag' | 'gear' | 'boxes' | 'boxCoins' | 'onSale' | 'held' | 'jobs' | 'worth') => rows.reduce((s, r) => s + r[k], 0);
  return {
    rows,
    total: {
      coins: sum('coins'), bag: sum('bag'), gear: sum('gear'), boxes: sum('boxes'), boxCoins: sum('boxCoins'),
      onSale: sum('onSale'), held: sum('held'), jobs: sum('jobs'), worth: sum('worth'),
      saddlebag: rows.reduce((s, r) => s + (r.saddlebag ?? 0), 0),
    },
  };
}
