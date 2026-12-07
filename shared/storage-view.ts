/**
 * ITEMS IP2 — «Мои склады / My storage»: one read model of where a member's things are across the villages. Pure over
 * replicated state (no new money paths): every number here is a holding the ledger already counts —
 *   workshop / sawmill boxes (market.prod.box), running production jobs (reserved inputs, ETA),
 *   exchange hub boxes (market.book.box) and gear boxes (book.lotBox), open orders / gear lots / buy requests (escrow),
 *   work-order boxes (market.wo.box / ubox, incl. coins), freight the member posted (in transit) or carries (in the bag).
 * Each village row carries the existing claim commands that empty its boxes; they only work AT that village (server checks).
 */
import type { GameState, InvStack } from './types.ts';
import { MARKET_PAD, marketNear, villageMarket } from './market.ts';
import { boxStock } from './box-freight.ts';
import { tamedHorse } from './horse-aa.ts';
import { saddlebagKg } from './horse-feed.ts';
import { saddlebagCaps } from './horse-tack.ts';
import { frQuote } from './freight.ts';
import { jobView, type Prod } from './production.ts';
import type { Book } from './orderbook.ts';
import type { LotBook } from './orderbook-lots.ts';

export type StoreSrc = 'workshop' | 'exchange' | 'gear' | 'orders';
export interface StoreLine {
  src: StoreSrc;
  /** Where inside the village (a workshop site id, or the hub). */
  at?: string;
  item: string;
  qty: number;
  g?: number;
  dur?: number;
}
export interface StoreClaim {
  src: StoreSrc;
  cmd: { type: 'jobClaim'; site: string } | { type: 'orderClaim'; villageId: string } | { type: 'lotClaim'; villageId: string } | { type: 'woClaim'; villageId: string };
}
export interface StoreVillage {
  v: string;
  name: { ru: string; en: string } | null;
  near: boolean;
  dist: number | null;
  /** Things waiting to be taken here. */
  waiting: StoreLine[];
  coins: number;
  claims: StoreClaim[];
  /** Production running here for the member. */
  jobs: Array<{ id: string; site: string; done: number; units: number; state: string; eta: number }>;
  /** Escrow resting here: goods on sale / coins held for buys and requests. */
  onSale: Array<{ kind: 'order' | 'lot'; item: string; qty: number; price: number; g?: number }>;
  buying: Array<{ kind: 'order' | 'req'; item: string; qty: number; price: number; minG?: number; coins: number }>;
  /** I-D4a: plain goods in my boxes here that a courier could bring to the village I stand in (`frPostBox`). */
  send?: Array<{ item: string; qty: number; pay: number; dest: string }>;
}
export interface StorageView {
  villages: StoreVillage[];
  /** Freight the member posted (goods escrowed / on the road) and freight the member carries (goods in the bag). */
  freight: Array<{ id: string; role: 'posted' | 'carrying'; from: string; dest: string; item: string; qty: number; pay: number; taken: boolean; left: number }>;
  totals: { waiting: number; coins: number; jobs: number; freight: number };
  /** I-D4b: the tamed horse's saddlebag as a small container — `near` when the horse stands within SADDLEBAG_REACH. */
  saddlebag?: { near: boolean; dist: number; items: Array<{ item: string; qty: number }>; kg: number; capKg: number };
}
/** I-D4b: how close the horse must stand for its saddlebag to open in «My storage» (metres). */
export const SADDLEBAG_REACH = 8;

interface FrJob { id: string; by: string; hauler?: string; from: string; dest: string; item: string; qty: number; pay: number; exp: number; due?: number }
interface Wo { box: Record<string, Record<string, Record<string, number>>>; ubox: Record<string, Record<string, InvStack[]>> }

export function storageView(state: GameState, pid: string): StorageView {
  const mk = (state.market ?? {}) as { prod?: Prod; book?: LotBook & Book; wo?: Wo; fr?: { jobs: FrJob[] } };
  const p = state.activeId === pid ? state.player.position : (state.slices[pid] as unknown as { player?: { position: { x: number; z: number } } } | undefined)?.player?.position;
  const rows = new Map<string, StoreVillage>();
  const row = (v: string): StoreVillage => {
    let r = rows.get(v);
    if (!r) {
      const m = villageMarket(state, v);
      const dist = m && p ? Math.hypot(m.center.x - p.x, m.center.z - p.z) : null;
      r = { v, name: (m?.name as StoreVillage['name']) ?? null, near: !!m && dist !== null && dist <= m.radius + MARKET_PAD, dist: dist === null ? null : Math.round(dist), waiting: [], coins: 0, claims: [], jobs: [], onSale: [], buying: [] };
      rows.set(v, r);
    }
    return r;
  };
  const claim = (r: StoreVillage, c: StoreClaim) => {
    if (!r.claims.some((x) => JSON.stringify(x.cmd) === JSON.stringify(c.cmd))) r.claims.push(c);
  };

  // workshops: boxes + running jobs
  for (const [site, items] of Object.entries(mk.prod?.box?.[pid] ?? {})) {
    const v = site.split(':')[1];
    if (!v) continue;
    const r = row(v);
    let any = false;
    for (const [item, qty] of Object.entries(items)) if (qty > 0) (r.waiting.push({ src: 'workshop', at: site, item, qty }), (any = true));
    if (any) claim(r, { src: 'workshop', cmd: { type: 'jobClaim', site } });
  }
  for (const j of mk.prod?.jobs ?? []) {
    if (j.pid !== pid) continue;
    const v = j.site.split(':')[1];
    if (!v) continue;
    const eta = jobView(state, pid, j.site).jobs.find((x) => x.id === j.id)?.eta ?? 0;
    row(v).jobs.push({ id: j.id, site: j.site, done: j.done, units: j.units, state: j.state, eta });
  }
  // exchange: hub boxes, gear boxes, open orders, lots, requests
  for (const [v, items] of Object.entries(mk.book?.box?.[pid] ?? {})) {
    const r = row(v);
    let any = false;
    for (const [item, qty] of Object.entries(items)) if (qty > 0) (r.waiting.push({ src: 'exchange', item, qty }), (any = true));
    if (any) claim(r, { src: 'exchange', cmd: { type: 'orderClaim', villageId: v } });
  }
  for (const [v, list] of Object.entries(mk.book?.lotBox?.[pid] ?? {})) {
    if (!Array.isArray(list) || !list.length) continue;
    const r = row(v);
    for (const x of list) r.waiting.push({ src: 'gear', item: x.id, qty: 1, g: x.g ?? 0, dur: x.dur });
    claim(r, { src: 'gear', cmd: { type: 'lotClaim', villageId: v } });
  }
  for (const o of mk.book?.orders ?? []) {
    if (o.pid !== pid) continue;
    if (o.side === 'sell') row(o.v).onSale.push({ kind: 'order', item: o.item, qty: o.qty, price: o.price });
    else row(o.v).buying.push({ kind: 'order', item: o.item, qty: o.qty, price: o.price, coins: o.esc });
  }
  for (const l of mk.book?.lots ?? []) if (l.pid === pid) row(l.v).onSale.push({ kind: 'lot', item: l.row.id, qty: 1, price: l.price, g: l.row.g ?? 0 });
  for (const q of mk.book?.lotReqs ?? []) if (q.pid === pid) row(q.v).buying.push({ kind: 'req', item: q.item, qty: 1, price: q.price, minG: q.minG, coins: q.esc });
  // work orders / freight deliveries: the poster's box per village (goods, unique rows, coins)
  for (const [v, items] of Object.entries(mk.wo?.box?.[pid] ?? {})) {
    const r = row(v);
    let any = false;
    for (const [item, qty] of Object.entries(items)) {
      if (!(qty > 0)) continue;
      any = true;
      if (item === 'coins') r.coins += qty;
      else r.waiting.push({ src: 'orders', item, qty });
    }
    if (any) claim(r, { src: 'orders', cmd: { type: 'woClaim', villageId: v } });
  }
  for (const [v, list] of Object.entries(mk.wo?.ubox?.[pid] ?? {})) {
    if (!Array.isArray(list) || !list.length) continue;
    const r = row(v);
    for (const x of list) r.waiting.push({ src: 'orders', item: x.id, qty: 1, g: x.g ?? 0, dur: x.dur });
    claim(r, { src: 'orders', cmd: { type: 'woClaim', villageId: v } });
  }
  const freight: StorageView['freight'] = [];
  for (const j of mk.fr?.jobs ?? []) {
    const role = j.by === pid ? 'posted' : j.hauler === pid ? 'carrying' : null;
    if (!role) continue;
    const taken = j.hauler !== undefined;
    freight.push({ id: j.id, role, from: j.from, dest: j.dest, item: j.item, qty: j.qty, pay: j.pay, taken, left: Math.max(0, Math.round((taken ? (j.due ?? 0) : j.exp) - state.simTime)) });
  }
  // I-D4a: far boxes → "send here by freight" (only while I stand in a village; the courier walks the goods here)
  const here = marketNear(state, pid);
  if (here)
    for (const r of rows.values()) {
      if (r.near || r.v === here.id) continue;
      for (const [item, qty] of Object.entries(boxStock(state, pid, r.v))) {
        const q = frQuote(state, r.v, here.id, item, qty);
        if (q) (r.send ??= []).push({ item, qty, pay: q.pay, dest: here.id });
      }
    }
  const villages = [...rows.values()].filter((r) => r.waiting.length || r.coins || r.jobs.length || r.onSale.length || r.buying.length);
  villages.sort((a, b) => (a.near === b.near ? (a.dist ?? 1e9) - (b.dist ?? 1e9) : a.near ? -1 : 1));
  // I-D4b: the saddlebag (active member only: the horse is the active player's)
  let saddlebag: StorageView['saddlebag'];
  const h = state.activeId === pid ? tamedHorse(state) : undefined;
  if (h && p && (h.bag?.length ?? 0) > 0) {
    const dist = Math.round(Math.hypot(h.x - p.x, h.z - p.z));
    saddlebag = { near: dist <= SADDLEBAG_REACH, dist, items: (h.bag ?? []).filter((r) => r.qty > 0).map((r) => ({ item: r.id, qty: r.qty })), kg: saddlebagKg(h), capKg: saddlebagCaps(h).kg };
  }
  return {
    ...(saddlebag ? { saddlebag } : {}),
    villages,
    freight,
    totals: {
      waiting: villages.reduce((a, r) => a + r.waiting.reduce((x, l) => x + l.qty, 0), 0),
      coins: villages.reduce((a, r) => a + r.coins, 0),
      jobs: villages.reduce((a, r) => a + r.jobs.length, 0),
      freight: freight.length,
    },
  };
}
