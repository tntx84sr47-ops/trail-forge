/**
 * ITEMS I2: invariant fuzzer. Two family members (adult + child) in one Family room run seeded random command sequences:
 * drop / pick up, crate put / take (plain and unique), equip / unequip, exchange open / offer / confirm, family store,
 * parcels, village trade and packs, repair, craft, bag moves, disconnect / rejoin, txId replays and save / load.
 * After every step: structural invariants (each uid once, qty 1, durability in [0, max], no negative coins or stacks);
 * pure moves must conserve every unit, unique item and coin; a command by one member never changes what another member
 * owns (bag, worn gear, coins) unless both confirmed an exchange; a replayed txId changes nothing; save / load keeps
 * the ledger. 50 seeds.
 */
import { describe, it, expect } from 'vitest';
import { fairPrice, rowPrice } from '../shared/shops.ts';
import { villageNeeds } from '../shared/village-needs.ts';
import { RoomSim } from '../server/world/room-sim.ts';
import { checkInvariants, holdings, ledger, ledgerDiff, plainDurables } from '../shared/invariants.ts';
import { exchangeOf, TRADE_KEYS } from '../shared/market.ts';
import { ensureProd } from '../shared/production.ts';
import type { GameCommand, GameState, InvStack } from '../shared/types.ts';

const IDS = ['dad', 'kid'] as const;
type Pid = (typeof IDS)[number];

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const inv = (s: GameState, id: string): InvStack[] => (id === s.activeId ? s.inventory : s.slices[id]?.inventory) ?? [];
const body = (s: GameState, id: string) => (id === s.activeId ? s.player : s.slices[id]!.player);

/** Commands that only move things around: every unit, unique item and coin must be conserved. */
const PURE = new Set([
  'dropItem', 'containerPut', 'containerTake', 'equip', 'unequip', 'equipUid', 'equipTool', 'exchangeOpen', 'exchangeOffer',
  'exchangeConfirm', 'exchangeCancel', 'familyPut', 'familyTake', 'parcelSend', 'parcelClaim', 'invMove', 'villageTrade', 'packBuy', 'packDeliver', 'craftQueue', 'craftCancel', 'orderPlace', 'orderCancel', 'orderClaim', 'jobStart', 'jobCancel', 'jobClaim', 'woPost', 'woDeliver', 'woCancel', 'woClaim', 'frPost', 'frAccept', 'frDeliver', 'frCancel', 'frPostBox', 'cartLoad', 'cartUnload',
  'horseBagPut', 'horseBagTake', 'horseTackOn', 'horseTackOff', // I-C6
  'shopOpen', 'shopClose', 'shopBuy', 'shopTill', // LEAD G-3 (coins / goods only move)
]);
/** Commands allowed to change what another member owns. */
const SHARED = new Set(['exchangeConfirm', 'orderPlace']); // a fill pays the member whose resting order it matched

function jsonDiff(a: unknown, b: unknown, path = ''): string[] {
  if (JSON.stringify(a) === JSON.stringify(b)) return [];
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const out: string[] = [];
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) out.push(...jsonDiff((a as never)[k], (b as never)[k], `${path}.${k}`));
    return out;
  }
  return [`${path}: ${JSON.stringify(a)?.slice(0, 60)} → ${JSON.stringify(b)?.slice(0, 60)}`];
}

function setup(seed: number) {
  const r = new RoomSim({ seed });
  expect(r.join('dad', { profile: 'adult', char: 'hero' })).toBe(true);
  expect(r.join('kid', { profile: 'child', char: 'hero' })).toBe(true);
  const s = r.game.state;
  s.familyMode = seed % 5 !== 0; // every 5th seed runs Classic (no family store)
  const v = s.villages[0]!;
  for (const [i, id] of IDS.entries()) {
    const b = body(s, id);
    b.position.x = v.center.x + i;
    b.position.z = v.center.z;
    b.position.y = r.game.heightAt(b.position.x, b.position.z) + 1;
    const bag = inv(s, id);
    bag.push({ id: 'wood', qty: 30 } as InvStack, { id: 'stone', qty: 20 } as InvStack, { id: 'fiber', qty: 20 } as InvStack, { id: 'scrap', qty: 12 } as InvStack);
    bag.push({ id: 'vegetables', qty: 4, g: 2 } as InvStack, { id: 'vegetables', qty: 3, g: 1 } as InvStack, { id: 'charcoal', qty: 3 } as InvStack); // I9 graded food
    bag.push({ id: 'axe', qty: 1 } as InvStack, { id: 'pick', qty: 1 } as InvStack, { id: 'trail_boots', qty: 1 } as InvStack, { id: 'repair_kit', qty: 2 } as InvStack, { id: 'ranger_bag', qty: 1 } as InvStack);
    if (id === s.activeId) s.coins = 200;
    else s.slices[id]!.coins = 200;
  }
  v.stock.coins = 500;
  for (const x of s.villages) Object.assign(x.stock, { wood: 60, stone: 60, fiber: 60, coins: Math.max(x.stock.coins, 400) });
  for (const id of IDS) (id === s.activeId ? s.labor : s.slices[id]!.labor).points = 100;
  s.builds.push({ uid: 'fz_crate', id: 'crate', mat: 'wood', x: v.center.x + 1.5, y: r.game.heightAt(v.center.x + 1.5, v.center.z + 1), z: v.center.z + 1, rot: 0, hp: 100, owner: 'dad', access: 'family' } as never);
  s.builds.push({ uid: 'fz_bench', id: 'workbench', mat: 'wood', x: v.center.x - 1.5, y: r.game.heightAt(v.center.x - 1.5, v.center.z - 1), z: v.center.z - 1, rot: 0, hp: 100, owner: 'dad', access: 'family' } as never);
  s.cart = { id: 'fz_cart', x: v.center.x + 0.5, y: r.game.heightAt(v.center.x + 0.5, v.center.z), z: v.center.z, yaw: 0, hitchedHorseId: null, cargo: {} }; // E11b
  // I-C6: a tamed horse at the village and a broken pack saddle in the active bag (saddlebag + tack moves)
  const hz = s.horses[0];
  if (hz) Object.assign(hz, { tamed: true, summoned: true, x: v.center.x + 0.8, z: v.center.z - 0.8 });
  s.inventory.push({ id: 'pack_saddle', qty: 1, g: 2, dur: 0 } as InvStack);
  s.farms.push({ id: 'fz_plot', x: v.center.x + 2, z: v.center.z + 1.5, growT: 9999, ready: false } as never); // I9 fertilize target
  r.advance(1.2); // first tick: durable rows become unique instances
  return r;
}

function pickUid(s: GameState, id: string, R: () => number): string | undefined {
  const u = inv(s, id).filter((x) => x.uid !== undefined);
  return u.length ? u[Math.floor(R() * u.length)]!.uid : undefined;
}
function pickPlain(s: GameState, id: string, R: () => number): InvStack | undefined {
  const u = inv(s, id).filter((x) => x.uid === undefined);
  return u.length ? u[Math.floor(R() * u.length)] : undefined;
}

/** One random command for member `me` (null = no fitting command this turn). */
function randomCmd(r: RoomSim, me: Pid, R: () => number, tx: () => string): GameCommand | null {
  const s = r.game.state;
  const other = me === 'dad' ? 'kid' : 'dad';
  const v = s.villages[0]!;
  const n = 1 + Math.floor(R() * 4);
  const k = Math.floor(R() * 53); // 44..49: G-3 stalls, 50: G-4 village needs, 51: G-5 shop upgrade, 52: I-F5 chains / standing orders
  const any = (c: unknown) => c as GameCommand;
  switch (k) {
    case 0: {
      const u = pickUid(s, me, R);
      return u ? any({ type: 'dropItem', uid: u, txId: tx() }) : null;
    }
    case 1: {
      const p = pickPlain(s, me, R);
      return p ? any({ type: 'containerPut', uid: 'fz_crate', item: p.id, qty: Math.min(n, p.qty), txId: tx() }) : null;
    }
    case 2: {
      const c = s.builds.find((b) => b.uid === 'fz_crate')?.store?.slots ?? [];
      const p = c[Math.floor(R() * c.length)];
      if (!p) return null;
      return p.uid !== undefined
        ? any({ type: 'containerTake', uid: 'fz_crate', item: p.id, qty: 1, itemUid: p.uid, txId: tx() })
        : any({ type: 'containerTake', uid: 'fz_crate', item: p.id, qty: Math.min(n, p.qty), txId: tx() });
    }
    case 3: {
      const u = pickUid(s, me, R);
      return u ? any({ type: 'containerPut', uid: 'fz_crate', item: 'x', qty: 1, itemUid: u, txId: tx() }) : null;
    }
    case 4:
      return any(R() < 0.5 ? { type: 'equip', itemId: R() < 0.5 ? 'trail_boots' : 'ranger_bag' } : { type: 'unequip', slot: R() < 0.5 ? 'feet' : 'back' });
    case 5: {
      const u = pickUid(s, me, R);
      return u ? any(R() < 0.5 ? { type: 'equipUid', uid: u } : { type: 'equipTool', uid: u, off: R() < 0.3 }) : null;
    }
    case 6:
      return any({ type: 'exchangeOpen', with: other, txId: tx() });
    case 7: {
      const x = exchangeOf(s, me);
      if (!x) return null;
      const p = pickPlain(s, me, R);
      const u = pickUid(s, me, R);
      const gr = inv(s, me).find((q) => q.id === 'vegetables' && q.g !== undefined && q.uid === undefined); // I9c
      const graded = gr && R() < 0.5 ? [{ id: gr.id, g: R() < 0.1 ? 3 : gr.g, qty: Math.min(n, gr.qty + (R() < 0.1 ? 5 : 0)) }] : undefined;
      return any({ type: 'exchangeOffer', id: x.id, items: p && p.g === undefined ? { [p.id]: Math.min(n, p.qty) } : {}, coins: Math.floor(R() * 20), uids: u && R() < 0.6 ? [u] : [], ...(graded ? { graded } : {}) });
    }
    case 8: {
      const x = exchangeOf(s, me);
      return x ? any(R() < 0.9 ? { type: 'exchangeConfirm', id: x.id, rev: x.rev } : { type: 'exchangeCancel', id: x.id }) : null;
    }
    case 9: {
      const u = pickUid(s, me, R);
      const p = pickPlain(s, me, R);
      if (R() < 0.4 && u) return any({ type: 'familyPut', uid: u, txId: tx() });
      return any({ type: 'familyPut', coins: Math.floor(R() * 10), item: p?.id, qty: p ? Math.min(n, p.qty) : 0, txId: tx() });
    }
    case 10: {
      const f = s.market.family;
      const uq = f.uniq?.[Math.floor(R() * (f.uniq?.length ?? 0))];
      if (uq && R() < 0.5) return any({ type: 'familyTake', uid: uq.uid, txId: tx() });
      const ids = Object.keys(f.items);
      const id = ids[Math.floor(R() * ids.length)];
      return any({ type: 'familyTake', coins: Math.floor(R() * 5), item: id, qty: id ? Math.min(n, f.items[id]!) : 0, txId: tx() });
    }
    case 11: {
      const u = pickUid(s, me, R);
      const p = pickPlain(s, me, R);
      if (u && R() < 0.4) return any({ type: 'parcelSend', villageId: v.id, to: other, item: 'x', qty: 1, uid: u, txId: tx() });
      return p ? any({ type: 'parcelSend', villageId: v.id, to: R() < 0.7 ? other : me, item: p.id, qty: Math.min(n, p.qty), txId: tx() }) : null;
    }
    case 12: {
      const p = s.market.parcels.find((x) => x.to === me);
      return p ? any({ type: 'parcelClaim', id: p.id, txId: tx() }) : null;
    }
    case 13:
      return any({ type: 'villageTrade', villageId: v.id, side: R() < 0.5 ? 'buy' : 'sell', key: TRADE_KEYS[Math.floor(R() * TRADE_KEYS.length)], amount: n, txId: tx() });
    case 14:
      return any(R() < 0.5 ? { type: 'packBuy', villageId: v.id, key: TRADE_KEYS[Math.floor(R() * 3)], txId: tx() } : { type: 'packDeliver', txId: tx() });
    case 15: {
      const u = pickUid(s, me, R);
      return any(u && R() < 0.7 ? { type: 'repairItem', uid: u, txId: tx() } : { type: 'repairItem', slot: 'feet', txId: tx() });
    }
    case 16: {
      const len = inv(s, me).length;
      return len > 1 ? any({ type: 'invMove', from: Math.floor(R() * len), to: Math.floor(R() * len) }) : null;
    }
    case 17: {
      const ids = ['craft_axe', 'craft_pick', 'craft_plank', 'craft_rope', 'craft_repair_kit'];
      return any({ type: 'craftQueue', recipeId: ids[Math.floor(R() * ids.length)], qty: n });
    }
    case 18: {
      const q = (me === s.activeId ? s.craftQueue : s.slices[me]!.craftQueue).length;
      return q ? any({ type: 'craftCancel', index: Math.floor(R() * q) }) : null;
    }
    case 20:
      return any({ type: 'orderPlace', villageId: v.id, side: R() < 0.5 ? 'buy' : 'sell', item: ['wood', 'stone', 'ingot'][Math.floor(R() * 3)], qty: n * 2, price: 2 + Math.floor(R() * 6), ioc: R() < 0.2, txId: tx() });
    case 21: {
      const o = ((s.market as { book?: { orders: Array<{ id: string; pid: string }> } }).book?.orders ?? []).filter((x) => x.pid === me);
      return o.length ? any({ type: 'orderCancel', id: o[Math.floor(R() * o.length)]!.id, txId: tx() }) : null;
    }
    case 22:
      return any({ type: 'orderClaim', villageId: v.id, txId: tx() });
    case 23: // E08 production
      return any({ type: 'jobStart', site: `sawmill:${v.id}`, units: 1 + Math.floor(R() * 12), txId: tx() });
    case 24: {
      const j = ((s.market as { prod?: { jobs: Array<{ id: string; pid: string }> } }).prod?.jobs ?? []).filter((x) => x.pid === me);
      return j.length ? any({ type: 'jobCancel', id: j[Math.floor(R() * j.length)]!.id, txId: tx() }) : null;
    }
    case 25:
      return any({ type: 'jobClaim', site: `sawmill:${v.id}`, txId: tx() });
    case 26: // E10 work orders
      return any({ type: 'woPost', villageId: v.id, item: ['wood', 'stone', 'axe'][Math.floor(R() * 3)], qty: n, pay: 1 + Math.floor(R() * 5), txId: tx() });
    case 27: {
      const o = ((s.market as { wo?: { orders: Array<{ id: string; by: string; item: string }> } }).wo?.orders ?? []).filter((x) => x.by !== me);
      if (!o.length) return null;
      const pick = o[Math.floor(R() * o.length)]!;
      const uid = s.inventory.find((r) => r.id === pick.item && r.uid)?.uid;
      return any({ type: 'woDeliver', id: pick.id, qty: n, ...(uid ? { uids: [uid] } : {}), txId: tx() });
    }
    case 28: {
      const o = ((s.market as { wo?: { orders: Array<{ id: string; by: string }> } }).wo?.orders ?? []).filter((x) => x.by === me);
      return o.length ? any({ type: 'woCancel', id: o[Math.floor(R() * o.length)]!.id, txId: tx() }) : null;
    }
    case 29:
      return any({ type: 'woClaim', villageId: v.id, txId: tx() });
    case 30: { // E11 freight
      const vs = s.villages.filter((x) => x.id !== v.id);
      const dest = vs[Math.floor(R() * vs.length)]!.id;
      return any({ type: 'frPost', from: v.id, dest, item: ['wood', 'stone', 'axe'][Math.floor(R() * 3)], qty: n, pay: 1 + Math.floor(R() * 5), col: Math.floor(R() * 8), ...(R() < 0.1 ? { dur: 300 } : {}), txId: tx() });
    }
    case 31: {
      const j = ((s.market as { fr?: { jobs: Array<{ id: string; by: string; hauler?: string }> } }).fr?.jobs ?? []).filter((x) => x.by !== me && !x.hauler);
      return j.length ? any({ type: 'frAccept', id: j[Math.floor(R() * j.length)]!.id, ...(R() < 0.5 ? { cart: true } : {}), txId: tx() }) : null;
    }
    case 32: {
      const j = ((s.market as { fr?: { jobs: Array<{ id: string; hauler?: string }> } }).fr?.jobs ?? []).filter((x) => x.hauler === me);
      return j.length ? any({ type: 'frDeliver', id: j[Math.floor(R() * j.length)]!.id, txId: tx() }) : null;
    }
    case 33: {
      const j = ((s.market as { fr?: { jobs: Array<{ id: string; by: string }> } }).fr?.jobs ?? []).filter((x) => x.by === me);
      return j.length ? any({ type: 'frCancel', id: j[Math.floor(R() * j.length)]!.id, txId: tx() }) : null;
    }
    case 34: // E11b: the family cart (no txId: not replayed)
    case 35:
      return any({ type: k === 34 ? 'cartLoad' : 'cartUnload', item: ['wood', 'stone', 'fiber'][Math.floor(R() * 3)], qty: 1 + Math.floor(R() * 30) });
    case 36: { // I5b: refit a random instance (refused unless a workbench is in reach and the item has variants)
      const u = pickUid(s, me, R);
      return u ? any({ type: 'itemRefit', uid: u, sg: ['swift', 'sturdy', 'steady', null][Math.floor(R() * 4)], txId: tx() }) : null;
    }
    case 37: { // E08b: start with a quote sent back (right, or stale on purpose)
      const units = 1 + Math.floor(R() * 8);
      const wage = Math.ceil(0.2 * units) + (R() < 0.3 ? 1 : 0);
      return any({ type: 'jobStart', site: `sawmill:${v.id}`, units, quote: { wage, n: units * 2 }, txId: tx() });
    }
    case 44:
      return any({ type: 'shopOpen', uid: 'fz_crate', name: 'Fz', txId: tx() });
    case 45:
    case 46: {
      const fz = s.builds.find((b) => b.uid === 'fz_crate');
      const sh = (fz as { shop?: Parameters<typeof rowPrice>[0] } | undefined)?.shop;
      const ur = R() < 0.5 && sh ? fz!.store?.slots.find((x) => x.uid !== undefined) : undefined; // G-3b: a unique piece on the shelf
      if (ur && sh) return any({ type: 'shopBuy', uid: 'fz_crate', item: ur.id, itemUid: ur.uid, qty: 1, price: rowPrice(sh, ur) + (R() < 0.15 ? 1 : 0), txId: tx() });
      const item = ['wood', 'stone', 'rope'][Math.floor(R() * 3)]!;
      const shop = (s.builds.find((b) => b.uid === 'fz_crate') as { shop?: { prices: Record<string, number> } } | undefined)?.shop;
      const price = (shop?.prices[item] ?? fairPrice(item)) + (R() < 0.15 ? 1 : 0); // sometimes stale on purpose
      return any({ type: 'shopBuy', uid: 'fz_crate', item, qty: n, price, txId: tx() });
    }
    case 47:
      return any({ type: 'shopPrice', uid: 'fz_crate', item: ['wood', 'stone', 'rope'][Math.floor(R() * 3)], price: R() < 0.2 ? 0 : Math.max(1, Math.round(fairPrice('wood') * (0.3 + R() * 2))) });
    case 48:
      return any({ type: 'shopTill', uid: 'fz_crate', txId: tx() });
    case 49:
      return R() < 0.25 ? any({ type: 'shopClose', uid: 'fz_crate', txId: tx() }) : null;
    case 50: { // G-4: deliver to the village needs board (a sink: goods are used up, coins come from the treasury)
      const w = villageNeeds(s, v.id)[Math.floor(R() * 3)];
      return w ? any({ type: 'needDeliver', villageId: v.id, item: R() < 0.1 ? 'axe' : w.item, qty: n, txId: tx() }) : null;
    }
    case 52: // I-F5 / I-G3: a standing order (repeat 0..6, 6 = invalid) from the bag or from my boxes in this village (all-or-nothing)
      return any({
        type: 'jobStart',
        site: `${['sawmill', 'forge', 'smelter', 'bakery'][Math.floor(R() * 4)]}:${v.id}`,
        units: 1 + Math.floor(R() * 4),
        ...(R() < 0.4 ? { src: 'box' } : R() < 0.5 ? { chain: true } : {}), // I-G5 chain order (side inputs held)
        repeat: Math.floor(R() * 7),
        ...(R() < 0.4 ? { until: Math.floor(R() * 30) } : {}), // I-G3 keep stocked (0 = invalid)
        ...(R() < 0.3 ? { feed: Math.floor(R() * 60) } : {}), // I-G7 keep the village fed (bakery ok, others refused)
        txId: tx(),
      });
    case 51: // LEAD G-5: upgrade the stall (a sink: materials used up, coins to the village treasury); refused without rank / goods
      return R() < 0.3 ? any({ type: 'shopUpgrade', uid: 'fz_crate', txId: tx() }) : null;
    case 38: // I9: eat a graded vegetable (or the lowest grade)
      return any(R() < 0.5 ? { type: 'eatCrop', g: Math.floor(R() * 3) } : { type: 'useItem', itemId: 'vegetables' });
    case 39: // I9: fertilize the plot next to the village (refused when far / ripe / done / no charcoal)
      return any({ type: 'farmFertilize' });
    case 40: { // I9b: move a graded stack through a crate / family store / parcel, both ways (the grade must survive)
      const c = Math.floor(R() * 5);
      const crate = s.builds.find((b) => b.uid === 'fz_crate')?.store?.slots ?? [];
      const fam = (s.market.family as { graded?: InvStack[] }).graded ?? [];
      const src = c === 3 ? crate : c === 4 ? fam : inv(s, me);
      const row = src.find((x) => x.id === 'vegetables' && x.g !== undefined && x.uid === undefined);
      if (!row) return null;
      const q = Math.min(n, row.qty);
      const g = R() < 0.1 ? 3 : row.g; // sometimes a grade that is not there: must be refused
      if (c === 0) return any({ type: 'containerPut', uid: 'fz_crate', item: 'vegetables', qty: q, g, txId: tx() });
      if (c === 1) return any({ type: 'familyPut', item: 'vegetables', qty: q, g, txId: tx() });
      if (c === 2) return any({ type: 'parcelSend', villageId: v.id, to: other, item: 'vegetables', qty: q, g, txId: tx() });
      if (c === 3) return any({ type: 'containerTake', uid: 'fz_crate', item: 'vegetables', qty: q, g, txId: tx() });
      return any({ type: 'familyTake', item: 'vegetables', qty: q, g, txId: tx() });
    }
    case 41: { // I-C6: saddlebag put / take (plain goods; graded pieces must be refused) and tack on / off (broken saddle too)
      const c = Math.floor(R() * 4);
      if (c === 0) return any({ type: 'horseBagPut', item: ['wood', 'stone', 'fiber', 'axe', 'pack_saddle'][Math.floor(R() * 5)], qty: n });
      if (c === 1) return any({ type: 'horseBagTake', item: ['wood', 'stone', 'fiber'][Math.floor(R() * 3)], qty: n });
      if (c === 2) return any({ type: 'horseTackOn', item: 'pack_saddle', uid: pickUid(s, 'pack_saddle', R) });
      return any({ type: 'horseTackOff', slot: 'pack' });
    }
    case 42: { // I-D4a / I-D3a: courier offer from a far box (goods from the member's boxes there), forge job with a chosen recipe
      const vs = s.villages.filter((x) => x.id !== v.id);
      const from = vs[Math.floor(R() * vs.length)]!.id;
      if (R() < 0.5) return any({ type: 'frPostBox', from, dest: v.id, item: ['plank', 'wood', 'stone', 'axe'][Math.floor(R() * 4)], qty: n, ...(R() < 0.5 ? { pay: 1 + Math.floor(R() * 5) } : {}), txId: tx() });
      return any({ type: 'jobStart', site: `forge:${v.id}`, units: 1 + Math.floor(R() * 4), recipe: ['craft_iron_rod', 'craft_iron_sheet', 'craft_rivet', 'craft_bow'][Math.floor(R() * 4)], txId: tx() });
    }
    case 43: { // I-E7: repair a workshop's tools (some wear set up first: jobs in a short fuzz run barely wear them)
      const site = `${['sawmill', 'forge', 'kiln'][Math.floor(R() * 3)]}:${v.id}`;
      if (R() < 0.7) (ensureProd(s).wear ??= {})[site] = Math.floor(R() * 100);
      return any({ type: 'siteRepair', site, txId: tx() });
    }
    default:
      return null;
  }
}

function runSeed(seed: number, steps: number): string[] {
  const R = rng(seed * 7919 + 13);
  let r = setup(seed);
  const errs: string[] = [];
  let txN = 0;
  const pool: GameCommand[] = [];
  const tx = () => (R() < 0.15 && txN > 0 ? `t${seed}-${Math.floor(R() * txN)}` : `t${seed}-${txN++}`);
  const fail = (step: number, what: string) => errs.push(`seed ${seed} step ${step}: ${what}`);
  const issues = (step: number, tag: string) => {
    for (const x of checkInvariants(r.game.state)) fail(step, `${tag} ${x.kind} @${x.where}: ${x.detail}`);
  };
  issues(-1, 'setup');
  for (let step = 0; step < steps && errs.length < 5; step++) {
    const s = r.game.state;
    const roll = R();
    if (roll < 0.08) {
      // time passes: pick-ups, ticks, wear; no unique item may vanish
      const a = ledger(s);
      r.advance(0.2 + R() * 1.5);
      const b = ledger(r.game.state);
      for (const u of Object.keys(a.uniq)) if (!b.uniq[u]) fail(step, `advance lost uid ${u} (${a.uniq[u]})`);
      issues(step, 'advance');
      continue;
    }
    if (roll < 0.1) {
      // disconnect / rejoin
      const who = IDS[Math.floor(R() * 2)]!;
      const a = ledger(s);
      r.leave(who);
      r.join(who, { profile: who === 'dad' ? 'adult' : 'child', char: 'hero' });
      const d = ledgerDiff(a, ledger(r.game.state));
      if (d.length) fail(step, `rejoin changed ledger: ${d.join(', ')}`);
      issues(step, 'rejoin');
      continue;
    }
    if (roll < 0.12) {
      // save / load into a new room
      const a = ledger(s);
      const h = IDS.map((id) => holdings(s, id));
      r = new RoomSim({ seed, save: r.save() });
      for (const id of IDS) r.join(id, { profile: id === 'dad' ? 'adult' : 'child', char: 'hero' });
      const d = ledgerDiff(a, ledger(r.game.state));
      if (d.length) fail(step, `save/load changed ledger: ${d.join(', ')}`);
      IDS.forEach((id, i) => {
        if (holdings(r.game.state, id) !== h[i]) fail(step, `save/load changed holdings of ${id}`);
      });
      issues(step, 'load');
      continue;
    }
    if (roll < 0.14) {
      // use wears a random unique item down (what gathering / fighting does), so repairs have work to do
      const who = IDS[Math.floor(R() * 2)]!;
      const u = inv(s, who).filter((x) => x.uid !== undefined && x.dur !== undefined);
      const row = u[Math.floor(R() * u.length)];
      if (row) row.dur = Math.floor(row.dur! * R());
      continue;
    }
    if (roll < 0.15) {
      // travel between the home village and the farthest one (pack routes, far parcels / crates)
      const who = IDS[Math.floor(R() * 2)]!;
      const v0 = s.villages[0]!;
      const far = s.villages.reduce((a, x) => (Math.hypot(x.center.x - v0.center.x, x.center.z - v0.center.z) > Math.hypot(a.center.x - v0.center.x, a.center.z - v0.center.z) ? x : a));
      const p = body(s, who).position;
      const to = Math.hypot(p.x - v0.center.x, p.z - v0.center.z) < 20 ? far : v0;
      r.place(who, to.center.x + (who === 'dad' ? 0 : 1), to.center.z);
      continue;
    }
    if (roll < 0.2 && pool.length) {
      // replay an earlier command with a txId: it must change nothing
      const { _by: who, ...c } = pool[Math.floor(R() * pool.length)]! as GameCommand & { _by: Pid };
      const before = r.stateHash();
      const before0 = JSON.stringify(r.toJson());
      const a = ledger(s);
      r.command(who, c as GameCommand);
      const d = ledgerDiff(a, ledger(r.game.state));
      if (d.length) fail(step, `replay ${c.type} changed ledger: ${d.join(', ')}`);
      if (r.stateHash() !== before && ['dropItem', 'containerPut', 'containerTake', 'familyPut', 'familyTake', 'parcelSend', 'parcelClaim', 'villageTrade', 'packBuy', 'packDeliver', 'repairItem', 'orderPlace', 'orderCancel', 'orderClaim', 'jobStart', 'jobCancel', 'jobClaim', 'woPost', 'woDeliver', 'woCancel', 'woClaim', 'frPost', 'frAccept', 'frDeliver', 'frCancel', 'frPostBox', 'siteRepair', 'shopOpen', 'shopClose', 'shopBuy', 'shopTill', 'shopUpgrade'].includes(c.type))
        fail(step, `replay ${JSON.stringify(c)} changed state: ${jsonDiff(JSON.parse(before0), r.toJson()).slice(0, 4).join('; ')}`);
      continue;
    }
    const me = IDS[Math.floor(R() * 2)]!;
    const cmd = randomCmd(r, me, R, tx);
    if (!cmd) continue;
    const a = ledger(s);
    const other = me === 'dad' ? 'kid' : 'dad';
    const ho = holdings(s, other);
    const res = r.command(me, cmd);
    const st = r.game.state;
    if (PURE.has(cmd.type)) {
      const d = ledgerDiff(a, ledger(st));
      if (d.length) fail(step, `${me} ${JSON.stringify(cmd)} (${res.ok ? 'ok' : 'rejected'}) broke conservation: ${d.join(', ')}`);
    } else {
      const b = ledger(st);
      for (const u of Object.keys(a.uniq)) if (!b.uniq[u]) fail(step, `${cmd.type} lost uid ${u} (${a.uniq[u]})`);
    }
    if (!SHARED.has(cmd.type) && holdings(st, other) !== ho) fail(step, `${me} ${JSON.stringify(cmd)} changed what ${other} owns`);
    issues(step, `${me} ${cmd.type}`);
    const t = (cmd as { txId?: string }).txId;
    if (t && st.market.seen.includes(t)) pool.push(Object.assign({ _by: me }, cmd) as GameCommand); // applied (claimed) commands only: RoomSim answers ok for handled-but-refused ones
  }
  // I-H3: whatever path added a durable item, one second of play later it is a real instance in every bag
  r.advance(1.2);
  for (const x of plainDurables(r.game.state)) fail(steps, `plain durable row after 1 s: ${x}`);
  return errs;
}

describe('I2 invariant fuzzer', () => {
  // 50 seeds in 10 groups; each seed yields to the event loop so the vitest worker never blocks for long (CI RPC timeout).
  for (let g = 0; g < 10; g++) {
    it(`seeds ${g * 5 + 1}–${g * 5 + 5}: random moves keep every item, uid, durability and coin consistent`, async () => {
      const all: string[] = [];
      for (let seed = g * 5 + 1; seed <= g * 5 + 5; seed++) {
        all.push(...runSeed(seed, 220));
        await new Promise((r) => setTimeout(r, 0));
      }
      expect(all.slice(0, 12)).toEqual([]);
    }, 60_000);
  }
});
