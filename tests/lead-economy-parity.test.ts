/* LEAD economy parity (APPLE-FIRST suggestion 5). The economy must come out the same on every client and server:
   (1) a recorded family-economy session replays bit-identically (per-second world hashes);
   (2) a reconnect in the middle (save -> new room from the save -> members rejoin) ends in the same economy;
   (3) every failed command (junk, stale, far, refused) changes nothing: ledger exact and the economy print identical;
   (4) a repeated txId is a no-op. */
import { describe, it, expect } from 'vitest';
import { RoomSim, type RoomLog } from '../server/world/room-sim.ts';
import { ledger, ledgerDiff } from '../shared/invariants.ts';
import { MEMBERS, economyPrint, phaseA, phaseB, scriptedEconomy, txId } from './economy-parity.ts';
import { fairPrice } from '../shared/shops.ts';

describe('economy parity: replay', () => {
  const logs = [0, 1, 2].map((i) => scriptedEconomy(i));
  it.each(logs.map((l, i) => [i, l] as const))('session %i replays with every per-second hash identical', (_i, log) => {
    const out = RoomSim.replay(log);
    expect(out.checked).toBeGreaterThanOrEqual(100);
    expect(out.firstBad).toBe(null);
    expect(out.ok).toBe(true);
  });
  it('the sessions really trade: stalls open, family buys and shifts were commands in the log', () => {
    for (const l of logs) {
      const types = new Set(l.entries.filter((e) => e.k === 'cmd').map((e) => (e as { cmd: { type: string } }).cmd.type));
      for (const t of ['shopOpen', 'shopBuy', 'shopStand', 'jobShift', 'shopBrand', 'shopTill']) expect(types.has(t)).toBe(true);
    }
  });
  it('a log survives JSON (what a native client or a dev script stores and reads)', () => {
    expect(RoomSim.replay(JSON.parse(JSON.stringify(logs[1])) as RoomLog).ok).toBe(true);
  });
  it('a tampered log is caught', () => {
    const bad = JSON.parse(JSON.stringify(logs[0])) as RoomLog;
    const i = bad.entries.findIndex((e) => e.k === 'cmd' && (e as { cmd: { type: string } }).cmd.type === 'shopBuy');
    (bad.entries[i] as unknown as { cmd: { qty: number } }).cmd.qty += 3;
    expect(RoomSim.replay(bad).ok).toBe(false);
  });
});

const fresh = (seed: number) => {
  const r = new RoomSim({ seed });
  for (const m of MEMBERS) r.join(m.id, { profile: m.profile, char: m.char } as never);
  return r;
};

describe('economy parity: reconnect in the middle', () => {
  it('save -> new room from the save -> members rejoin: the same economy as an uninterrupted run', () => {
    const a = fresh(410);
    phaseB(a, phaseA(a));

    const b = fresh(410);
    const u = phaseA(b);
    const saved = b.save();
    const b2 = new RoomSim({ seed: 410, save: saved });
    for (const m of MEMBERS) b2.join(m.id, { profile: m.profile, char: m.char } as never);
    expect(economyPrint(b2.game.state)).toBe(economyPrint(b.game.state)); // nothing lost over the reconnect
    phaseB(b2, u);
    expect(ledgerDiff(ledger(a.game.state), ledger(b2.game.state))).toEqual([]);
    expect(economyPrint(b2.game.state)).toBe(economyPrint(a.game.state));
  });
});

describe('economy parity: failed and repeated commands', () => {
  it('junk, stale, far, refused and unknown-uid commands change nothing', () => {
    const r = fresh(420);
    const u = phaseA(r);
    const s = r.game.state;
    const v = s.villages[0]!;
    const before = economyPrint(s);
    const L0 = ledger(s);
    const bad: [string, Record<string, unknown>][] = [
      ['kid', { type: 'shopBuy', uid: 'nope', item: 'wood', qty: 1, price: 5, txId: txId() }],
      ['kid', { type: 'shopBuy', uid: u.dadShop, item: 'wood', qty: -3, price: fairPrice('wood'), txId: txId() }],
      ['kid', { type: 'shopBuy', uid: u.dadShop, item: 'wood', qty: 1, price: Number.NaN, txId: txId() }],
      ['kid', { type: 'shopBuy', uid: u.dadShop, item: 'wood', qty: 1e9, price: fairPrice('wood'), txId: txId() }],
      ['kid', { type: 'shopBuy', uid: u.dadShop, item: 'wood', qty: 1, price: fairPrice('wood') + 9, txId: txId() }],
      ['kid', { type: 'shopPrice', uid: u.dadShop, item: 'wood', price: 1 }], // not his shop
      ['kid', { type: 'shopUpgrade', uid: u.dadShop, txId: txId() }],
      ['kid', { type: 'shopHire', uid: u.kidShop, txId: txId() }],
      ['kid', { type: 'shopTill', uid: u.dadShop, txId: txId() }],
      ['dad', { type: 'shopStand', uid: u.dadShop, on: 'yes' }],
      ['dad', { type: 'jobShift', site: 'sawmill:nowhere', on: true }],
      ['dad', { type: 'jobShift', site: 'nonsense', on: true }],
      ['dad', { type: 'shopBrand', name: 'X', color: 99 }],
    ];
    for (const [who, cmd] of bad) {
      expect(r.command(who, cmd as never).ok, JSON.stringify(cmd)).toBe(false);
      expect(economyPrint(s), JSON.stringify(cmd)).toBe(before);
    }
    // container moves answer with the real result and change nothing when refused
    for (const cmd of [
      { type: 'containerPut', uid: u.dadShop, item: 'wood', qty: -1, txId: txId() },
      { type: 'containerPut', uid: u.dadShop, item: 'wood', qty: Number.NaN, txId: txId() },
      { type: 'containerPut', uid: u.dadShop, item: 'wood', qty: 1e9, txId: txId() },
      { type: 'containerTake', uid: 'nope', item: 'wood', qty: 1, txId: txId() },
      { type: 'containerTake', uid: u.dadShop, item: 'wood', qty: -5, txId: txId() },
    ]) {
      expect(r.command('dad', cmd as never).ok, JSON.stringify(cmd)).toBe(false);
      expect(economyPrint(s), JSON.stringify(cmd)).toBe(before);
    }
    // a far buyer
    r.place('kid', v.center.x + 70, v.center.z);
    expect(r.command('kid', { type: 'shopBuy', uid: u.dadShop, item: 'wood', qty: 1, price: fairPrice('wood'), txId: txId() } as never).ok).toBe(false);
    expect(economyPrint(s)).toBe(before);
    expect(ledgerDiff(L0, ledger(s))).toEqual([]);
  });
  it('a repeated txId is a no-op: the second delivery changes nothing', () => {
    const r = fresh(430);
    const u = phaseA(r);
    const s = r.game.state;
    const id = txId();
    const cmd = { type: 'shopBuy', uid: u.dadShop, item: 'wood', qty: 1, price: fairPrice('wood'), txId: id } as never;
    const first = r.command('kid', cmd).ok;
    const once = economyPrint(s);
    const second = r.command('kid', cmd).ok;
    expect(first).toBe(true);
    expect(second).toBe(false);
    expect(economyPrint(s)).toBe(once);
  });
});
