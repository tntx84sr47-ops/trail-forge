/**
 * ITEMS I2: economy invariants. One read-only pass over every place an item or a coin can be, so tests (and the TF_TEST
 * server hook) can prove that moves never mint, lose or duplicate anything:
 *  - every unique item (uid) exists exactly once, with qty 1 and durability in [0, max];
 *  - every stack has a finite positive quantity; nobody holds negative or non-finite coins;
 *  - worn gear belongs to exactly one member;
 *  - `ledger()` totals units per item id (plain qty + one per unique row) and coins over players, worn gear, crates,
 *    parcels, the family store, ground drops, felled logs, trade packs, village stock, village building projects (paid in, not yet built) and materials paid into queued crafts, so `ledgerDiff(before, after)` of a pure
 *    move is empty. Exchanges are not escrow (offered goods stay in the bag until both confirm), so they need no line.
 */
import type { GameState, GearSlot, InvStack } from './types.ts';
import { itemMax, isDurable, INSTANCE_CAP } from './repair.ts';
import { STOCK_ITEM, TRADE_KEYS, type TradeKey } from './market.ts';
import type { Grade } from './quality.ts';
import { RECIPES } from './data.ts';
import type { Book } from './orderbook.ts';
import type { LotBook } from './orderbook-lots.ts';
import type { Prod } from './production.ts';
import type { WoState } from './contracts.ts';
import type { FrState } from './freight.ts';

export interface Issue {
  kind: 'dup_uid' | 'bad_dur' | 'bad_qty' | 'bad_coins' | 'uniq_qty' | 'worn_mismatch';
  where: string;
  detail: string;
}

export interface Ledger {
  /** Units per item id (plain quantity + one per unique row, worn gear included). */
  units: Record<string, number>;
  /** uid → "id|grade|maker" for every unique item (durability excluded: wear is not a move). */
  uniq: Record<string, string>;
  /** Coins of every member, the family wallet and every village treasury. */
  coins: number;
  /** W2-07 s3: uids a village market bought as plain stock lately (a sale, not a loss: the unit count above still holds). */
  sold?: string[];
}

interface Worn {
  equipment?: Partial<Record<GearSlot, string>>;
  equipQ?: Partial<Record<GearSlot, { g: number; dur: number; uid?: string; by?: string; sg?: import('./quality.ts').Sidegrade }>>;
}

/** Each member with the fields that are theirs (top level for the active member, the slice for everyone else). */
type Member = { id: string; inv: InvStack[]; coins: number; worn: Worn; queue: GameState['craftQueue'] };
function members(state: GameState): Member[] {
  const out: Member[] = [];
  const seen = new Set<string>();
  type Src = { inventory?: InvStack[]; coins?: number; craftQueue?: GameState['craftQueue'] } & Worn;
  const push = (id: string, src: Src) => {
    if (seen.has(id)) return;
    seen.add(id);
    out.push({ id, inv: src.inventory ?? [], coins: src.coins ?? 0, worn: src, queue: src.craftQueue ?? [] });
  };
  push(state.activeId, state as unknown as Src);
  for (const [id, sl] of Object.entries(state.slices ?? {})) push(id, sl as unknown as Src);
  return out;
}

type Visit = (where: string, row: InvStack) => void;

/** Every row with its location label. Worn pieces are reported as rows (id, qty 1, uid, grade, durability, maker). */
function walk(state: GameState, visit: Visit, coin: (where: string, n: number) => void, issues?: Issue[]): void {
  const wornSeen = new Map<object, string>();
  for (const m of members(state)) {
    for (const r of m.inv) visit(`inv:${m.id}`, r);
    // Queued crafts hold their paid materials until the job finishes (cancel refunds them).
    for (const job of m.queue) {
      const rec = RECIPES.find((x) => x.id === job.recipeId);
      for (const [k, v] of Object.entries(rec?.cost ?? {})) if (v) visit(`craft:${m.id}`, { id: k as never, qty: v * job.qty });
    }
    coin(`coins:${m.id}`, m.coins);
    const eq = m.worn.equipment;
    if (eq && issues) {
      const owner = wornSeen.get(eq);
      if (owner) issues.push({ kind: 'worn_mismatch', where: `worn:${m.id}`, detail: `shares worn gear with ${owner}` });
      wornSeen.set(eq, m.id);
    }
    for (const [slot, id] of Object.entries(eq ?? {})) {
      if (!id) continue;
      const q = m.worn.equipQ?.[slot as GearSlot];
      visit(`worn:${m.id}:${slot}`, q ? { id: id as never, qty: 1, uid: q.uid, g: q.g as Grade, dur: q.dur, by: q.by, sg: q.sg } : { id: id as never, qty: 1 });
    }
    for (const slot of Object.keys(m.worn.equipQ ?? {})) {
      if (issues && m.worn.equipQ?.[slot as GearSlot] && !eq?.[slot as GearSlot]) issues.push({ kind: 'worn_mismatch', where: `worn:${m.id}:${slot}`, detail: 'quality without an item' });
    }
  }
  for (const b of state.builds ?? []) for (const r of b.store?.slots ?? []) visit(`crate:${b.uid}`, r);
  for (const b of state.builds ?? []) { const till = (b as { shop?: { till?: number } }).shop?.till; if (till) coin(`shop:${b.uid}`, till); } // ==== LEAD ==== G-3 stall till
  // I-C6: the horse saddlebag and worn tack (pack saddle, blanket) hold items too — before, putting wood in the saddlebag
  // looked like wood vanishing, and a broken saddle on the horse was outside the uid / durability checks.
  for (const h of (state.horses ?? []) as { id: string; bag?: InvStack[]; tack?: Record<string, InvStack | string | undefined> }[]) {
    for (const r of h.bag ?? []) visit(`horse:${h.id}`, r);
    for (const [slot, r] of Object.entries(h.tack ?? {})) if (r) visit(`tack:${h.id}:${slot}`, typeof r === 'string' ? { id: r as never, qty: 1 } : r);
  }
  // E11b: goods on the cart (cartLoad, freight on the cart) — before, loading the cart looked like goods vanishing
  for (const [id, n] of Object.entries(state.cart?.cargo ?? {})) if (n) visit('cart', { id: id as never, qty: n });
  const mk = state.market;
  if (mk) {
    for (const p of mk.parcels ?? []) visit(`parcel:${p.id}`, p.row ?? { id: p.item as never, qty: p.qty });
    for (const [id, n] of Object.entries(mk.family?.items ?? {})) visit('family', { id: id as never, qty: n });
    for (const r of mk.family?.uniq ?? []) visit('family', r);
    for (const r of mk.family?.graded ?? []) visit('family', r);
    coin('family', mk.family?.coins ?? 0);
    for (const [pid, pk] of Object.entries(mk.packs ?? {})) visit(`pack:${pid}`, { id: STOCK_ITEM[pk.key as TradeKey] ?? pk.key, qty: pk.qty } as InvStack);
  }
  // E05 exchange: buy escrow (coins), sell escrow (goods), goods owned at a hub, fees taken out (explicit sink).
  const book = (mk as { book?: Book } | undefined)?.book;
  if (book) {
    for (const o of book.orders) {
      if (o.side === 'buy') coin(`order:${o.id}`, o.esc);
      else visit(`order:${o.id}`, { id: o.item as never, qty: o.qty });
    }
    for (const [pid, hubs] of Object.entries(book.box)) for (const [v, items] of Object.entries(hubs)) for (const [id, n] of Object.entries(items)) visit(`box:${pid}:${v}`, { id: id as never, qty: n });
    coin('sink:fees', book.sunk);
    // IQ4b gear lots: the listed item rests on the book; bought / returned items wait in a gear box at the hub.
    const lb = book as LotBook;
    for (const l of lb.lots ?? []) visit(`lot:${l.id}`, l.row);
    for (const r of lb.lotReqs ?? []) coin(`lotreq:${r.id}`, r.esc); // IQ4c buy-request escrow
    for (const [pid, hubs] of Object.entries(lb.lotBox ?? {})) for (const [v, rows] of Object.entries(hubs)) for (const r of rows) visit(`lotbox:${pid}:${v}`, r);
    // I-A1 caravans: goods and coins in their pools (what they brought in is subtracted in ledger(), see carMint).
    for (const [v, c] of Object.entries(book.car ?? {})) {
      for (const [id, n] of Object.entries(c.goods)) if (n) visit(`caravan:${v}`, { id: id as never, qty: n });
      coin(`caravan:${v}`, c.coins);
    }
  }
  // E08 production: inputs reserved by jobs, wages held for unfinished units, output waiting at the site.
  const prod = (mk as { prod?: Prod } | undefined)?.prod;
  if (prod) {
    for (const j of prod.jobs) {
      for (const [id, n] of Object.entries(j.res)) if (n > 0) visit(`job:${j.id}`, { id: id as never, qty: n });
      for (const [id, n] of Object.entries(j.side ?? {})) if (n > 0) visit(`job:${j.id}:side`, { id: id as never, qty: n }); // I-G5 held side inputs
      coin(`job:${j.id}`, j.esc);
    }
    for (const [pid, sites] of Object.entries(prod.box)) for (const [site, items] of Object.entries(sites)) for (const [id, n] of Object.entries(items)) visit(`site:${pid}:${site}`, { id: id as never, qty: n });
  }
  // E10 work orders: escrowed pay, delivered goods waiting for the poster (plain and exact unique rows).
  const wo = (mk as { wo?: WoState } | undefined)?.wo;
  if (wo) {
    for (const o of wo.orders) coin(`wo:${o.id}`, o.esc);
    for (const [pid, vs] of Object.entries(wo.box)) for (const [v, items] of Object.entries(vs)) for (const [id, n] of Object.entries(items)) {
      if (id === 'coins') coin(`wobox:${pid}:${v}`, n);
      else visit(`wobox:${pid}:${v}`, { id: id as never, qty: n });
    }
    for (const [pid, vs] of Object.entries(wo.ubox)) for (const [v, rows] of Object.entries(vs)) for (const r of rows) visit(`wobox:${pid}:${v}`, r);
  }
  // E11 freight: pay + collateral held, goods waiting at the start village until a hauler takes them (then they are in a bag).
  const fr = (mk as { fr?: FrState } | undefined)?.fr;
  if (fr) {
    for (const j of fr.jobs) {
      coin(`fr:${j.id}`, j.esc);
      if (j.goods > 0) visit(`fr:${j.id}`, { id: j.item as never, qty: j.goods });
    }
  }
  for (const d of state.drops ?? []) visit(`drop:${d.id}`, d.row ?? { id: d.item as never, qty: d.qty });
  // WORLD W-C1 felled logs hold their wood until picked up (or turned into a wood pile at the cap): count it where it lies.
  for (const l of (state as { logs?: { id: string; qty: number }[] }).logs ?? []) if (l.qty > 0) visit(`log:${l.id}`, { id: 'wood' as never, qty: l.qty });
  for (const v of state.villages ?? []) {
    for (const k of TRADE_KEYS) if (v.stock[k]) visit(`village:${v.id}`, { id: STOCK_ITEM[k], qty: v.stock[k] });
    // I-B2g: materials paid into the current building project are held until a stage is built (that build is the sink).
    const paid = v.project?.delivered as Partial<Record<TradeKey, number>> | undefined;
    if (paid) for (const k of TRADE_KEYS) if ((paid[k] ?? 0) > 0) visit(`project:${v.id}`, { id: STOCK_ITEM[k], qty: paid[k]! });
    coin(`village:${v.id}`, v.stock.coins);
  }
}

/** Totals for conservation checks. */
export function ledger(state: GameState): Ledger {
  const out: Ledger = { units: {}, uniq: {}, coins: 0 };
  walk(
    state,
    (_w, r) => {
      // graded stacks without uid (I9 crops) count per grade, so a transfer that drops or forges the grade is caught
      const key = r.uid === undefined && r.g !== undefined ? `${r.id}#${r.g}` : r.id;
      out.units[key] = (out.units[key] ?? 0) + (r.uid !== undefined ? 1 : r.qty);
      if (r.uid !== undefined) out.uniq[r.uid] = `${r.id}|${r.g ?? 0}|${r.by ?? ''}`;
    },
    (_w, n) => {
      out.coins += n;
    },
  );
  // I-A1: caravans are an explicit source — what they brought into the world is not a mint by a move.
  const sold = (state.market as { uidOut?: string[] } | undefined)?.uidOut;
  if (sold?.length) out.sold = [...sold];
  const mint = (state.market as { book?: Book } | undefined)?.book?.carMint;
  if (mint) {
    out.coins -= mint.coins;
    for (const [id, n] of Object.entries(mint.goods)) if (n) out.units[id] = (out.units[id] ?? 0) - n;
  }
  return out;
}

const EPS = 1e-6;

/** Human-readable differences between two ledgers (empty = conserved). `allow` lists item ids that may change. */
export function ledgerDiff(a: Ledger, b: Ledger, opts: { coins?: number; allow?: string[] } = {}): string[] {
  const out: string[] = [];
  const ids = new Set([...Object.keys(a.units), ...Object.keys(b.units)]);
  for (const id of ids) {
    if (opts.allow?.includes(id)) continue;
    const d = (b.units[id] ?? 0) - (a.units[id] ?? 0);
    if (Math.abs(d) > EPS) out.push(`${id} ${d > 0 ? '+' : ''}${d}`);
  }
  // A uid may appear (a plain durable stack became instances: the unit count above proves nothing was minted),
  // but an existing one must never vanish or change item, grade or maker.
  for (const u of Object.keys(a.uniq)) {
    if (opts.allow?.includes(String(a.uniq[u]!.split('|')[0]))) continue;
    if (b.uniq[u] === undefined && b.sold?.includes(u) && !a.sold?.includes(u)) continue; // W2-07 s3: sold to a village
    if (a.uniq[u] !== b.uniq[u]) out.push(`uid ${u}: ${a.uniq[u]} → ${b.uniq[u] ?? '∅'}`);
  }
  const dc = b.coins - a.coins - (opts.coins ?? 0);
  if (Math.abs(dc) > EPS) out.push(`coins ${dc > 0 ? '+' : ''}${dc}`);
  return out;
}

/** Structural invariants that hold at every moment, whatever happened before. */
export function checkInvariants(state: GameState): Issue[] {
  const issues: Issue[] = [];
  const where = new Map<string, string>();
  walk(
    state,
    (w, r) => {
      if (!Number.isFinite(r.qty) || r.qty <= 0) issues.push({ kind: 'bad_qty', where: w, detail: `${r.id} qty ${r.qty}` });
      if (r.uid === undefined) return;
      if (r.qty !== 1) issues.push({ kind: 'uniq_qty', where: w, detail: `${r.id}#${r.uid} qty ${r.qty}` });
      const prev = where.get(r.uid);
      if (prev) issues.push({ kind: 'dup_uid', where: w, detail: `${r.id}#${r.uid} also in ${prev}` });
      where.set(r.uid, w);
      if (r.dur !== undefined) {
        const max = itemMax(r.id, (r.g ?? 0) as Grade, r.sg);
        if (!Number.isFinite(r.dur) || r.dur < -EPS || r.dur > max + EPS) issues.push({ kind: 'bad_dur', where: w, detail: `${r.id}#${r.uid} dur ${r.dur}/${max}` });
      }
    },
    (w, n) => {
      if (!Number.isFinite(n) || n < -EPS) issues.push({ kind: 'bad_coins', where: w, detail: String(n) });
    },
    issues,
  );
  return issues;
}

/**
 * ITEMS I-H3: plain (no uid, no condition) durable rows in a member's bag while that item still has room for instances.
 * A path may add one (a room member's starting hammer, a plain stack moved past another bag's INSTANCE_CAP); the per-second
 * items tick turns it into an instance, so after ≥ 1 s of play this must be empty.
 */
export function plainDurables(state: GameState): string[] {
  const out: string[] = [];
  for (const m of members(state)) {
    const inst = new Map<string, number>();
    for (const r of m.inv) if (r.uid !== undefined) inst.set(r.id, (inst.get(r.id) ?? 0) + 1);
    for (const r of m.inv) if (r.uid === undefined && isDurable(r.id) && (inst.get(r.id) ?? 0) < INSTANCE_CAP) out.push(`${m.id}: ${r.id} ×${r.qty}`);
  }
  return out;
}

/** Fingerprint of what member `pid` owns (bag, worn gear, coins). A command by someone else must not change it,
 *  except an exchange both sides confirmed. Durability is part of it: nobody else's action may wear your gear. */
export function holdings(state: GameState, pid: string): string {
  const m = members(state).find((x) => x.id === pid);
  if (!m) return '';
  const rows: string[] = [];
  const add = (w: string, r: InvStack) => rows.push(r.uid !== undefined ? `${w}:${r.id}#${r.uid}:${r.g ?? 0}:${r.dur}` : `${w}:${r.id}`);
  const plain: Record<string, number> = {};
  for (const r of m.inv) {
    if (r.uid !== undefined) add('b', r);
    else plain[r.id] = (plain[r.id] ?? 0) + r.qty;
  }
  for (const [slot, id] of Object.entries(m.worn.equipment ?? {})) {
    if (!id) continue;
    const q = m.worn.equipQ?.[slot as GearSlot];
    add(`w${slot}`, { id: id as never, qty: 1, uid: q?.uid ?? '-', g: q?.g as Grade, dur: q?.dur });
  }
  rows.sort();
  return JSON.stringify({ rows, plain: Object.entries(plain).sort(), coins: m.coins });
}
