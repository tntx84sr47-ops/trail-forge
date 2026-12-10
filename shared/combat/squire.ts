/**
 * SQ1 (S-3fd4737, owner batch 2 Q1, LEAD-approved 2026-12-08) — the child is the grown-up's squire in a Family boss
 * fight: "stand behind the parent, like an armourer of old times". This module only says WHERE: while a boss is up in a
 * gentle world and a child member and a grown-up are both at its arena, the child's squire spot is SQUIRE_BACK m behind
 * the nearest grown-up, on the side away from the boss. Nothing pulls the child there and nothing happens if she never
 * goes (LEAD (c): no timer, no "you failed" line); the client draws a soft ring and says one line. The child is already
 * never targeted in Family / Classic (companions.ts targetable), so the spot is a role, not extra protection.
 * SQ2 (below): the hand-over itself. SQ3: the chip.
 * Pure: recomputed from the state each call (host and guests agree; nothing saved).
 */
import type { GameEvent, GameState, InvStack } from '../types.ts';
import { ITEMS } from '../data.ts';
import { addItem, plainTotal, putUnique, rowsAfter, takePlain, takeUid } from '../inventory.ts';
import { playerLoad, unitWeight } from '../weight.ts';
import { levelStats } from '../balance.ts';
import { BOSS_DEFS } from './bosses.ts';
import { isChildMember } from './companions.ts';
import { playersOf } from './mobs.ts';
import { gentle } from './rules.ts';
import { logItemGift } from '../gift-log.ts';

/** Metres behind the grown-up (away from the boss). */
export const SQUIRE_BACK = 2.5;
/** Within this many metres of the spot the child counts as "at the spot". */
export const SQUIRE_SPOT_R = 1.5;
/** Extra metres around a boss's arena that still count as being at the fight. */
export const SQUIRE_ARENA_PAD = 5;

export interface SquireSpot {
  child: string;
  adult: string;
  boss: string;
  x: number;
  z: number;
}

/** Every child's squire spot right now (empty outside a gentle boss fight). */
export function squireSpots(state: GameState): SquireSpot[] {
  if (!gentle(state)) return [];
  const bosses = (state.combat?.bosses ?? []).filter((b) => b.mode !== 'calmed' && b.mode !== 'defeated');
  if (!bosses.length) return [];
  const members = playersOf(state);
  const out: SquireSpot[] = [];
  for (const kid of members) {
    if (!isChildMember(state, kid.id)) continue;
    let best: SquireSpot | null = null;
    let bestD = Infinity;
    for (const b of bosses) {
      const reach = (BOSS_DEFS[b.id]?.arena ?? 20) + SQUIRE_ARENA_PAD;
      if (Math.hypot(kid.pos.x - b.home.x, kid.pos.z - b.home.z) > reach) continue;
      for (const ad of members) {
        if (ad.id === kid.id || isChildMember(state, ad.id)) continue;
        if (Math.hypot(ad.pos.x - b.home.x, ad.pos.z - b.home.z) > reach) continue;
        const d = Math.hypot(ad.pos.x - kid.pos.x, ad.pos.z - kid.pos.z);
        if (d >= bestD) continue;
        let dx = ad.pos.x - b.x;
        let dz = ad.pos.z - b.z;
        let l = Math.hypot(dx, dz);
        if (l < 0.01) {
          // standing on the boss: fall back to "behind, toward the child"
          dx = kid.pos.x - ad.pos.x;
          dz = kid.pos.z - ad.pos.z;
          l = Math.hypot(dx, dz) || 1;
        }
        bestD = d;
        best = { child: kid.id, adult: ad.id, boss: b.uid, x: ad.pos.x + (dx / l) * SQUIRE_BACK, z: ad.pos.z + (dz / l) * SQUIRE_BACK };
      }
    }
    if (best) out.push(best);
  }
  return out;
}

/** This member's squire spot, or null (not a child, no gentle boss fight, no grown-up at it). */
export function squireOf(state: GameState, pid: string): SquireSpot | null {
  return squireSpots(state).find((s) => s.child === pid) ?? null;
}

/** Is the child standing at her squire spot? */
export function atSquireSpot(state: GameState, pid: string, spot: SquireSpot | null = squireOf(state, pid)): boolean {
  if (!spot) return false;
  const p = playersOf(state).find((m) => m.id === pid);
  return !!p && Math.hypot(p.pos.x - spot.x, p.pos.z - spot.z) <= SQUIRE_SPOT_R;
}

// ---------------------------------------------------------------- SQ2: hand over (server-authoritative)

/** How near (m) the grown-up must be for a hand-over. */
export const SQUIRE_GIVE_R = 4;
/** Ammo a gentle world really spends (sling stones, darts and nets are free in Family; arrows count). */
export const SQUIRE_AMMO: readonly string[] = ['blunt_arrow', 'arrow', 'stone'];
/** Food the grown-up can eat. */
export const SQUIRE_FOOD: readonly string[] = ['meat', 'bread', 'jerky'];
/** Most of one item per tap. */
export const SQUIRE_MAX_QTY = 10;

export type GiveRefusal = 'not_child' | 'no_fight' | 'far' | 'not_allowed' | 'none' | 'last_food' | 'in_hand' | 'full' | 'heavy';
export interface GiveCmd {
  to: string;
  itemId: string;
  qty?: number;
  /** A tool: the exact row (its grade and wear go with it). */
  uid?: string;
}
type GiveResult = { ok: true; qty: number } | { ok: false; why: GiveRefusal };

const isTool = (id: string): boolean => !!(ITEMS as Record<string, { tool?: boolean } | undefined>)[id]?.tool;
const countOf = (inv: readonly InvStack[], ids: readonly string[]): number => inv.reduce((n, r) => n + (ids.includes(r.id) ? (r.qty ?? 1) : 0), 0);

/**
 * The child (state.activeId: room commands run inside withPlayer) hands `qty` of `itemId` (or the tool row `uid`) to the
 * grown-up `to`. Rules (LEAD 2026-12-08): only a child, only in a gentle boss fight, only within SQUIRE_GIVE_R m of that
 * grown-up (online, at the same fight); ammo, food or a working tool only; never the child's last food or the only tool in
 * her hand (refused, the chip shows why); refused when the grown-up's bag has no row for it or it would put him over his
 * carry limit (ITEMS' own bag / weight functions, read only). Nothing is lost or created: the items move bag to bag.
 */
export function squireGive(state: GameState, cmd: GiveCmd, events: GameEvent[]): GiveResult {
  const res = check(state, cmd);
  const me = state.activeId;
  if (res.ok === false) {
    events.push({ type: 'toast', key: `toast.squire_${res.why}`, pid: me });
    return res;
  }
  const adult = state.slices[cmd.to]!;
  const id = cmd.itemId;
  if (cmd.uid) {
    const row = takeUid(state.inventory, cmd.uid)!;
    putUnique(adult.inventory, row);
  } else {
    takePlain(state.inventory, id, res.qty);
    addItem(adult.inventory, id as never, res.qty);
  }
  // S-1c7e8f9: the same `item_gift` act as a one-sided exchange (ITEMS I-D11), so the family «Last gifts» list shows it
  logItemGift(state, me, cmd.to, { items: cmd.uid ? {} : { [id]: res.qty }, coins: 0 }, { items: {}, coins: 0 }, cmd.uid ? [id] : []);
  const c = state.combat!;
  const boss = squireOf(state, me)?.boss;
  if (boss && c.sqBoss !== boss) {
    c.sqHelp = {}; // SQ3: a new fight counts from 0 (the last fight's count stays until then, for its finish card)
    c.sqBoss = boss;
  }
  c.sqHelp = c.sqHelp ?? {};
  c.sqHelp[me] = (c.sqHelp[me] ?? 0) + 1;
  events.push({ type: 'toast', key: 'toast.squire_thanks', args: { item: id, qty: res.qty }, pid: cmd.to });
  events.push({ type: 'toast', key: 'toast.squire_gave', args: { item: id, qty: res.qty }, pid: me });
  events.push({ type: 'fx', name: 'squire:give', x: adult.player.position.x, y: adult.player.position.y + 1, z: adult.player.position.z, pid: me });
  return res;
}

function check(state: GameState, cmd: GiveCmd): GiveResult {
  const me = state.activeId;
  if (!isChildMember(state, me)) return { ok: false, why: 'not_child' };
  const spot = squireOf(state, me);
  if (!spot) return { ok: false, why: 'no_fight' };
  const adult = state.slices?.[cmd.to];
  const at = playersOf(state).find((p) => p.id === cmd.to);
  if (!adult || !at || isChildMember(state, cmd.to) || !squireSpots(state).some((s) => s.child === me)) return { ok: false, why: 'far' };
  if (Math.hypot(at.pos.x - state.player.position.x, at.pos.z - state.player.position.z) > SQUIRE_GIVE_R) return { ok: false, why: 'far' };
  const id = cmd.itemId;
  const tool = isTool(id);
  if (!tool && !SQUIRE_AMMO.includes(id) && !SQUIRE_FOOD.includes(id)) return { ok: false, why: 'not_allowed' };
  const inv = state.inventory;
  let qty = 1;
  if (tool) {
    const row = cmd.uid ? inv.find((r) => r.uid === cmd.uid && r.id === id) : undefined;
    if (!row || ((row as { dur?: number }).dur ?? 1) <= 0) return { ok: false, why: 'none' };
    const copies = inv.filter((r) => r.id === id).length;
    if (state.hotbar[state.hotbarIndex] === id && copies <= 1) return { ok: false, why: 'in_hand' };
  } else {
    if (cmd.uid) return { ok: false, why: 'not_allowed' };
    const have = plainTotal(inv, id);
    qty = Math.max(1, Math.min(SQUIRE_MAX_QTY, Math.floor(cmd.qty ?? 1), have));
    if (have <= 0) return { ok: false, why: 'none' };
    if (SQUIRE_FOOD.includes(id) && countOf(inv, SQUIRE_FOOD) - qty <= 0) return { ok: false, why: 'last_food' };
  }
  const slots = levelStats(adult.vitals.level).bagSlots;
  if (rowsAfter(adult.inventory, tool ? [] : [id], {}, tool ? 1 : 0) > slots) return { ok: false, why: 'full' };
  const load = playerLoad({ ...state, ...adult } as GameState);
  if (load.kg + unitWeight(id) * qty > load.cap) return { ok: false, why: 'heavy' };
  return { ok: true, qty };
}
