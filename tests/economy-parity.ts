/* LEAD economy parity fixtures (APPLE-FIRST suggestion 5: protect the economy and cross-play with authoritative
   command / reconnect / failed-transaction parity before a native release). A scripted family economy session —
   stalls, prices, family buys, a duplicate txId, a stale price, a far buyer, counter and crew shifts, the brand,
   upgrades that must be refused — runs through real RoomSim calls, so it is recorded as a RoomLog and every other
   client (web, a native one later) can be checked against the same bytes. */
import { RoomSim, type RoomLog } from '../server/world/room-sim.ts';
import { ledger } from '../shared/invariants.ts';
import { hashJson } from '../shared/multi.ts';
import { fairPrice } from '../shared/shops.ts';
import type { GameState } from '../shared/types.ts';

export const MEMBERS = [
  { id: 'dad', profile: 'adult', char: 'hero' },
  { id: 'kid', profile: 'child', char: 'jacqueline' },
] as const;

let tx = 0;
export const txId = (): string => `p${tx++}`;

/** The economy as a client sees it, reduced to what must never differ between runs: coins, items, shops, brand, XP. */
export function economyPrint(s: GameState): string {
  return hashJson({
    L: ledger(s),
    shops: s.builds.filter((b) => (b as { shop?: unknown }).shop).map((b) => ({ uid: b.uid, owner: b.owner, shop: (b as { shop?: unknown }).shop, store: (b as { store?: unknown }).store })),
    brand: (s.market as { brand?: unknown } | undefined)?.brand ?? null,
    skills: s.skills,
  } as never);
}

/** Places a crate by the real build commands near the village market (the first free spot of a fixed ring, so the run is deterministic). */
export function build(r: RoomSim, id: string, k: number): string {
  const v = r.game.state.villages[0]!;
  for (let a = 0; a < 24; a++) {
    const ang = (a / 24) * Math.PI * 2 + k * 0.7;
    const rad = 10 + k * 3 + (a % 4) * 4;
    const n0 = r.game.state.builds.length;
    r.command(id, { type: 'buildSelect', id: 'crate' } as never);
    r.command(id, { type: 'buildGhost', x: v.center.x + Math.cos(ang) * rad, z: v.center.z + Math.sin(ang) * rad } as never);
    r.command(id, { type: 'buildPlace' } as never);
    if (r.game.state.builds.length > n0) return r.game.state.builds[r.game.state.builds.length - 1]!.uid;
  }
  throw new Error('no free spot for a crate');
}
/** Stand a member at a build (within reach of its container / counter). */
export function at(r: RoomSim, id: string, uid: string): void {
  const b = r.game.state.builds.find((x) => x.uid === uid)!;
  r.place(id, b.x + 1.2, b.z);
}
export const run = (r: RoomSim, sec: number): void => {
  for (let t = 0; t < sec; t += 0.25) r.advance(0.25);
};

/** Phase A: set up the stalls and trade. Returns the stall uids. */
export function phaseA(r: RoomSim): { dadShop: string; kidShop: string } {
  const v = r.game.state.villages[0]!;
  MEMBERS.forEach((m, k) => r.place(m.id, v.center.x + k * 0.8, v.center.z));
  const dadShop = build(r, 'dad', 1);
  const kidShop = build(r, 'kid', 2);
  const c = (id: string, cmd: Record<string, unknown>) => r.command(id, cmd as never);
  at(r, 'dad', dadShop);
  at(r, 'kid', kidShop);
  c('dad', { type: 'shopOpen', uid: dadShop, name: 'Wood', txId: txId() });
  c('kid', { type: 'shopOpen', uid: kidShop, name: 'Stone', txId: txId() });
  c('kid', { type: 'containerPut', uid: kidShop, item: 'stone', qty: 8, txId: txId() });
  at(r, 'dad', dadShop);
  c('dad', { type: 'containerPut', uid: dadShop, item: 'wood', qty: 12, txId: txId() });
  at(r, 'kid', dadShop);
  // family buys: a good one, a duplicate of it (same txId), a stale price, a far buyer, junk
  const buy = txId();
  c('kid', { type: 'shopBuy', uid: dadShop, item: 'wood', qty: 2, price: fairPrice('wood'), txId: buy });
  c('kid', { type: 'shopBuy', uid: dadShop, item: 'wood', qty: 2, price: fairPrice('wood'), txId: buy });
  c('kid', { type: 'shopBuy', uid: dadShop, item: 'wood', qty: 1, price: fairPrice('wood') + 7, txId: txId() });
  at(r, 'dad', kidShop);
  c('dad', { type: 'shopBuy', uid: kidShop, item: 'stone', qty: 3, price: fairPrice('stone'), txId: txId() });
  at(r, 'dad', dadShop);
  r.place('kid', v.center.x + 60, v.center.z);
  c('kid', { type: 'shopBuy', uid: dadShop, item: 'wood', qty: 1, price: fairPrice('wood'), txId: txId() });
  at(r, 'kid', dadShop);
  c('kid', { type: 'shopBrand', name: 'Bedoev House', color: 3 });
  c('dad', { type: 'shopStand', uid: dadShop, on: true });
  c('kid', { type: 'shopStand', uid: dadShop, on: true }); // the apprentice seat
  c('dad', { type: 'shopUpgrade', uid: dadShop, txId: txId() }); // refused: rank / materials
  c('dad', { type: 'shopHire', uid: dadShop, txId: txId() }); // refused: a stall has no keeper seat
  run(r, 90); // villagers walk in
  return { dadShop, kidShop };
}
/** Phase B: collect, a workshop crew, close. */
export function phaseB(r: RoomSim, u: { dadShop: string; kidShop: string }): void {
  const c = (id: string, cmd: Record<string, unknown>) => r.command(id, cmd as never);
  const site = `sawmill:${r.game.state.villages[0]!.id}`;
  at(r, 'dad', u.dadShop);
  at(r, 'kid', u.kidShop);
  c('dad', { type: 'shopTill', uid: u.dadShop, txId: txId() });
  c('kid', { type: 'shopTill', uid: u.kidShop, txId: txId() });
  const v = r.game.state.villages[0]!;
  r.place('dad', v.center.x, v.center.z);
  r.place('kid', v.center.x + 0.8, v.center.z);
  c('dad', { type: 'jobStart', site, units: 3, txId: txId() });
  c('dad', { type: 'jobShift', site, on: true });
  c('kid', { type: 'jobShift', site, on: true });
  run(r, 40);
  at(r, 'dad', u.dadShop);
  at(r, 'kid', u.kidShop);
  c('dad', { type: 'shopTill', uid: u.dadShop, txId: txId() });
  c('kid', { type: 'shopClose', uid: u.kidShop, txId: txId() });
  run(r, 5);
}

/** One recorded session; `i` varies the seed (and who joins first) so the fixtures differ. */
export function scriptedEconomy(i: number): RoomLog {
  tx = 0;
  const r = new RoomSim({ seed: 300 + i, record: true });
  (i % 2 ? [...MEMBERS].reverse() : [...MEMBERS]).forEach((m) => r.join(m.id, { profile: m.profile, char: m.char } as never));
  phaseB(r, phaseA(r));
  return r.log!;
}
