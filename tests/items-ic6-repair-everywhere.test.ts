/**
 * ITEMS I-C6 — broken gear stays repairable and is never deleted wherever it is: in a crate, in a village crate, worn by
 * the horse (pack saddle / blanket), handed to another player (E1 exchange). The saddlebag takes plain goods only: a broken
 * graded piece is refused there and stays in the bag. The ledger now counts the saddlebag and worn tack (before: wood put in
 * the saddlebag looked like wood vanishing; a broken saddle on the horse was outside the uid / durability checks).
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { RoomSim } from '../server/world/room-sim.ts';
import { contentsOf, isContainer } from '../shared/container.ts';
import { checkInvariants, ledger, ledgerDiff } from '../shared/invariants.ts';
import { exchangeOf } from '../shared/market.ts';
import { itemMax } from '../shared/repair.ts';
import { addItem } from '../shared/inventory.ts';
import { applySaveBlob, deserializeSave, serializeState } from '../shared/save.ts';
import type { GameState, InvStack, PlacedBuild } from '../shared/types.ts';

type G = ReturnType<typeof createGame>;
function camp(seed = 9): G {
  const g = createGame({ seed });
  g.tick(0.1);
  const s = g.state;
  const p = s.player.position;
  s.builds.push({ uid: 'ic6_bench', id: 'workbench', mat: 'wood', x: p.x + 1, y: p.y, z: p.z, rot: 0 } as PlacedBuild);
  s.builds.push({ uid: 'ic6_crate', id: 'crate', mat: 'wood', x: p.x - 1, y: p.y, z: p.z, rot: 0 } as PlacedBuild);
  for (const [id, n] of [['scrap', 80], ['wood', 80], ['hide', 40], ['fiber', 40]] as const) addItem(s.inventory, id as never, n);
  return g;
}
const row = (s: GameState, uid: string) => s.inventory.find((r) => r.uid === uid);
function repairs(g: G, uid: string, tx: string) {
  const r = row(g.state, uid)!;
  g.command({ type: 'repairItem', uid, txId: tx } as never);
  return r.dur!;
}
function horseHere(s: GameState) {
  const h = s.horses[0]!;
  Object.assign(h, { tamed: true, summoned: true, x: s.player.position.x + 1, z: s.player.position.z + 1 });
  return h as typeof h & { bag?: InvStack[]; tack?: Record<string, InvStack | undefined> };
}

describe('I-C6 broken gear: repairable everywhere, never deleted', () => {
  it('in a crate: put broken, time passes, take back, repair → same uid and grade, full durability', () => {
    const g = camp();
    const s = g.state;
    s.inventory.push({ id: 'axe', qty: 1, uid: 'c6_axe', g: 3, dur: 0 } as InvStack);
    expect(g.command({ type: 'containerPut', uid: 'ic6_crate', item: 'x', qty: 1, itemUid: 'c6_axe', txId: 'p1' } as never)).toBe(true);
    for (let i = 0; i < 30; i++) g.tick(0.2);
    expect(contentsOf(s.builds.find((b) => b.uid === 'ic6_crate')!).some((r) => r.uid === 'c6_axe')).toBe(true);
    g.command({ type: 'containerTake', uid: 'ic6_crate', item: 'axe', qty: 1, itemUid: 'c6_axe', txId: 't1' } as never);
    expect(repairs(g, 'c6_axe', 'r1')).toBe(itemMax('axe', 3));
    expect(row(s, 'c6_axe')).toMatchObject({ g: 3 });
  });

  it('in a village crate (I-C2) it survives the village sim and comes back repairable', () => {
    const g = camp();
    const s = g.state;
    g.tick(0.1);
    const vc = s.builds.find((b) => b.native && isContainer(b))!;
    s.player.position.x = vc.x + 1;
    s.player.position.z = vc.z;
    s.builds.push({ uid: 'ic6_bench2', id: 'workbench', mat: 'wood', x: vc.x + 2, y: 0, z: vc.z, rot: 0 } as PlacedBuild);
    s.inventory.push({ id: 'pick', qty: 1, uid: 'c6_pick', g: 2, dur: 0 } as InvStack);
    expect(g.command({ type: 'containerPut', uid: vc.uid, item: 'x', qty: 1, itemUid: 'c6_pick', txId: 'vp' } as never)).toBe(true);
    for (let i = 0; i < 20; i++) {
      s.player.position.x = vc.x + 1;
      g.tick(0.1);
    }
    g.command({ type: 'containerTake', uid: vc.uid, item: 'pick', qty: 1, itemUid: 'c6_pick', txId: 'vt' } as never);
    expect(row(s, 'c6_pick')).toMatchObject({ g: 2, dur: 0 });
    expect(repairs(g, 'c6_pick', 'vr')).toBeGreaterThan(0);
  });

  it('worn by the horse: a broken pack saddle stays on the horse (counted, checked), survives a save, comes off repairable', () => {
    const g = camp();
    const s = g.state;
    const h = horseHere(s);
    s.inventory.push({ id: 'pack_saddle', qty: 1, uid: 'c6_saddle', g: 1, dur: 0 } as InvStack);
    const before = ledger(s);
    expect(g.command({ type: 'horseTackOn', item: 'pack_saddle', uid: 'c6_saddle' } as never)).toBe(true);
    expect(h.tack?.pack?.uid).toBe('c6_saddle');
    expect(ledgerDiff(before, ledger(s))).toEqual([]); // the saddle moved, nothing vanished
    expect(ledger(s).uniq['c6_saddle']).toBeDefined();
    expect(checkInvariants(s)).toEqual([]);
    const g2 = createGame({ seed: 9 });
    applySaveBlob(g2.state, deserializeSave(serializeState(s))!);
    g2.tick(0.1);
    const s2 = g2.state;
    Object.assign(s2.horses[0]!, { x: s2.player.position.x + 1, z: s2.player.position.z + 1 });
    s2.builds.push({ uid: 'ic6_bench3', id: 'workbench', mat: 'wood', x: s2.player.position.x + 1, y: 0, z: s2.player.position.z, rot: 0 } as PlacedBuild);
    expect(g2.command({ type: 'horseTackOff', slot: 'pack' } as never)).toBe(true);
    expect(row(s2, 'c6_saddle')).toMatchObject({ g: 1, dur: 0 });
    expect(repairs(g2, 'c6_saddle', 'sr')).toBeGreaterThan(0);
  });

  it('saddlebag: plain goods are counted while there; a broken graded piece is refused and stays in the bag', () => {
    const g = camp();
    const s = g.state;
    horseHere(s);
    g.tick(0.1);
    const before = ledger(s);
    expect(g.command({ type: 'horseBagPut', item: 'wood', qty: 3 } as never)).toBe(true);
    expect(ledgerDiff(before, ledger(s))).toEqual([]);
    s.inventory.push({ id: 'axe', qty: 1, uid: 'c6_axe2', g: 4, dur: 0 } as InvStack);
    g.command({ type: 'horseBagPut', item: 'axe', qty: 1 } as never);
    expect(row(s, 'c6_axe2')).toMatchObject({ g: 4, dur: 0 });
    expect(repairs(g, 'c6_axe2', 'br')).toBe(itemMax('axe', 4));
  });

  it('handed to another player (exchange): arrives whole and broken, and the new owner can repair it', () => {
    const r = new RoomSim({ seed: 5 });
    r.join('dad', { profile: 'adult', char: 'hero' });
    r.join('kid', { profile: 'child', char: 'hero' });
    const s = r.game.state;
    s.familyMode = true;
    const acct = (id: string) => (id === s.activeId ? s : s.slices[id]!);
    const v = s.villages[0]!;
    for (const [i, id] of ['dad', 'kid'].entries()) {
      const p = acct(id).player.position;
      p.x = v.center.x + i;
      p.z = v.center.z;
    }
    s.builds.push({ uid: 'ic6_bench4', id: 'workbench', mat: 'wood', x: v.center.x + 0.5, y: 0, z: v.center.z + 1, rot: 0 } as PlacedBuild);
    acct('dad').inventory.push({ id: 'trail_boots', qty: 1, uid: 'c6_boots', g: 2, dur: 0, by: 'dad' } as InvStack);
    addItem(acct('kid').inventory, 'scrap' as never, 50);
    addItem(acct('kid').inventory, 'hide' as never, 50);
    r.command('dad', { type: 'exchangeOpen', with: 'kid', txId: 'o1' });
    const id = exchangeOf(s, 'dad')!.id;
    r.command('dad', { type: 'exchangeOffer', id, items: {}, coins: 0, uids: ['c6_boots'] } as never);
    const rev = s.market.trades[id]!.rev;
    r.command('dad', { type: 'exchangeConfirm', id, rev });
    r.command('kid', { type: 'exchangeConfirm', id, rev });
    const got = acct('kid').inventory.find((x) => x.uid === 'c6_boots')!;
    expect(got).toMatchObject({ g: 2, dur: 0, by: 'dad' });
    r.command('kid', { type: 'repairItem', uid: 'c6_boots', txId: 'kr' } as never);
    expect(acct('kid').inventory.find((x) => x.uid === 'c6_boots')!.dur).toBeGreaterThan(0);
    expect(checkInvariants(r.game.state)).toEqual([]);
  });
});
