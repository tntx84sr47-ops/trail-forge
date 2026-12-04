/** T-18 B1 acceptance: wear only from use, broken-but-kept, repair (field/workshop/station), txId idempotency, uid/g/dur through every transfer. */
import { describe, it, expect } from 'vitest';
import { createGame, serializeState, deserializeSave, applySaveBlob, type Game } from '../shared/index.ts';
import { RoomSim } from '../server/world/room-sim.ts';
import { craftDistribution, cumulative, statMult } from '../shared/quality.ts';
import { allRows, armorHit, craftOdds, itemMax, quoteRepair, stationMax } from '../shared/repair.ts';
import { exchangeOf } from '../shared/market.ts';
import { RECIPES } from '../shared/data.ts';
import type { InvStack } from '../shared/types.ts';

const R = (id: string) => RECIPES.find((r) => r.id === id)!;
function fresh(seed = 7): Game {
  const g = createGame({ seed, mapId: 'moontrail' });
  g.drainEvents();
  return g;
}
const give = (g: Game, id: string, n: number) => {
  const row = g.state.inventory.find((r) => r.id === id && r.uid === undefined && r.g === undefined);
  if (row) row.qty = n;
  else g.state.inventory.push({ id, qty: n } as never);
};
function bench(g: Game, id = 'workbench') {
  const p = g.state.player.position;
  const b = { uid: `wb_${id}`, id, mat: 'wood', x: p.x + 1, y: p.y, z: p.z, rot: 0 } as never;
  g.state.builds.push(b);
  return g.state.builds[g.state.builds.length - 1]!;
}
const uniques = (g: Game, id: string) => g.state.inventory.filter((r) => r.id === id && r.uid !== undefined);
function craftAxe(g: Game): InvStack {
  bench(g);
  give(g, 'wood', 20);
  give(g, 'scrap', 20);
  g.command({ type: 'craft', recipeId: 'craft_axe' });
  const axe = uniques(g, 'axe')[0]!;
  expect(axe).toBeTruthy();
  return axe;
}
const woodAll = (g: Game) =>
  g.state.inventory.filter((r) => r.id === 'wood').reduce((n, r) => n + r.qty, 0) + (g.state.drops ?? []).filter((d) => d.item === 'wood').reduce((n, d) => n + d.qty, 0);
function chopCycles(g: Game, n: number) {
  const tree = g.state.resources.find((r) => r.kind === 'tree' && r.hp > 0)!;
  tree.hp = tree.maxHp = 10_000;
  g.state.player.position.x = tree.x + 1;
  g.state.player.position.z = tree.z;
  g.state.hotbar[0] = 'axe' as never;
  g.state.hotbarIndex = 0;
  for (let i = 0; i < n; i++) {
    g.command({ type: 'action' });
    for (let k = 0; k < 24; k++) g.tick(0.05);
  }
}

describe('B1 quality odds (owner: exactly 75 % Legendary at all maxima)', () => {
  it('max station + profession + level + full condition = exactly 75 %, sums to 100, cumulative monotone', () => {
    const g = fresh();
    bench(g, 'workbench_3');
    g.state.skills[g.state.player.id] = { builder: 5, tracker: 5, trader: 0, farmer: 0 };
    g.state.vitals.level = 30;
    for (const id of ['craft_axe', 'craft_ranger_bag']) {
      const o = craftOdds(g.state, R(id));
      expect(o.s).toBe(1);
      expect(o.dist[4]).toBe(75);
      expect(o.dist.reduce((a, b) => a + b, 0)).toBe(100);
      const c = cumulative(o.dist);
      for (let k = 1; k < 5; k++) expect(c[k]!).toBeLessThanOrEqual(c[k - 1]!);
    }
  });
  it('worn station lowers the odds; broken station refuses the craft until repaired by hand', () => {
    const g = fresh();
    const b = bench(g, 'workbench_3');
    g.state.skills[g.state.player.id] = { builder: 5, tracker: 5, trader: 0, farmer: 0 };
    g.state.vitals.level = 30;
    b.sdur = stationMax(b) / 2;
    expect(craftOdds(g.state, R('craft_axe')).dist[4]).toBeLessThan(75);
    b.sdur = 0;
    give(g, 'wood', 30);
    give(g, 'scrap', 30);
    g.command({ type: 'craft', recipeId: 'craft_axe' });
    expect(uniques(g, 'axe').length).toBe(0);
    expect(g.drainEvents().some((e) => e.type === 'toast' && e.key === 'toast.station_broken')).toBe(true);
    // No deadlock: a station is repaired by hand (no other station needed), fully.
    const q = quoteRepair(g.state, { build: b.uid })!;
    expect(q.target).toBe(stationMax(b));
    g.command({ type: 'repairItem', build: b.uid, txId: 'st1' });
    expect(b.sdur).toBe(stationMax(b));
    g.command({ type: 'craft', recipeId: 'craft_axe' });
    expect(uniques(g, 'axe').length).toBe(1);
    expect(b.sdur).toBe(stationMax(b) - 1); // crafting wears the station
  });
  it('a capped recipe folds odds down, never loses probability', () => {
    expect(craftDistribution(1, 2).reduce((a, b) => a + b, 0)).toBeCloseTo(100, 9);
  });
});

describe('B1 wear only from real use', () => {
  it('standing around (wall time, offline time) never wears anything', () => {
    const g = fresh();
    const axe = craftAxe(g);
    g.command({ type: 'equipTool', uid: axe.uid! });
    const d = axe.dur;
    for (let i = 0; i < 600; i++) g.tick(0.1);
    expect(axe.dur).toBe(d);
  });
  it('axe: chop wears it, warns at 25 % and 10 %, breaks at 0, stops working (Classic), keeps uid/grade/maker forever', () => {
    const g = fresh();
    const axe = craftAxe(g);
    const { uid, g: grade, by } = axe;
    g.command({ type: 'equipTool', uid: uid! });
    const max = itemMax('axe', grade as 0);
    axe.dur = Math.ceil(max * 0.25) + 1;
    g.drainEvents();
    chopCycles(g, 4);
    const ev1 = g.drainEvents().map((e) => (e.type === 'toast' ? e.key : ''));
    expect(ev1).toContain('toast.wear25');
    axe.dur = Math.floor(max * 0.1) + 1;
    chopCycles(g, 2);
    expect(g.drainEvents().map((e) => (e.type === 'toast' ? e.key : ''))).toContain('toast.wear10');
    axe.dur = 2;
    chopCycles(g, 3);
    expect(axe.dur).toBe(0);
    const ev3 = g.drainEvents().map((e) => (e.type === 'toast' ? e.key : ''));
    expect(ev3).toContain('toast.item_broke');
    // broken: no gathering in Classic
    const wood0 = woodAll(g);
    chopCycles(g, 3);
    expect([...ev3, ...g.drainEvents().map((e) => (e.type === 'toast' ? e.key : ''))]).toContain('toast.tool_broken');
    expect(woodAll(g)).toBe(wood0);
    const kept = g.state.inventory.find((r) => r.uid === uid)!;
    expect(kept).toBeTruthy();
    expect(kept.g).toBe(grade);
    expect(kept.by).toBe(by);
    expect(kept.dur).toBe(0);
  });
  it('Family: a broken tool is a safe fallback (works by hand, slower), never deleted', () => {
    const g = fresh();
    g.state.familyMode = true;
    const axe = craftAxe(g);
    g.command({ type: 'equipTool', uid: axe.uid! });
    axe.dur = 0;
    const n0 = woodAll(g);
    chopCycles(g, 4);
    expect(woodAll(g)).toBeGreaterThan(n0);
    expect(axe.dur).toBe(0);
    expect(g.state.inventory.some((r) => r.uid === axe.uid)).toBe(true);
  });
  it('armour wears from damage taken; broken armour gives no armour; repair restores it', () => {
    const g = fresh();
    g.state.inventory.push({ id: 'hide_vest', qty: 1 } as never);
    g.command({ type: 'equip', itemId: 'hide_vest' } as never);
    const q = g.state.equipQ!.chest!;
    expect(q.uid).toBeTruthy();
    expect(q.dur).toBe(itemMax('hide_vest', 0));
    const ev: never[] = [];
    armorHit(g.state, ev);
    expect(q.dur).toBe(itemMax('hide_vest', 0) - 1);
    q.dur = 1;
    armorHit(g.state, ev);
    expect(q.dur).toBe(0);
    expect(statMult(q.g, 1, q.dur)).toBe(0); // broken = no armour
    bench(g);
    give(g, 'scrap', 50);
    give(g, 'hide', 50);
    g.command({ type: 'repair', slot: 'chest' });
    expect(q.dur).toBe(itemMax('hide_vest', 0));
    expect(statMult(q.g, 1, q.dur)).toBe(1);
  });
});

describe('B1 repair: quote before confirm, atomic, idempotent by txId', () => {
  it('workshop restores fully, broken items too; same txId twice = one repair; grade and uid unchanged', () => {
    const g = fresh();
    const axe = craftAxe(g);
    const { uid, g: grade } = axe;
    axe.dur = 0;
    give(g, 'scrap', 50);
    give(g, 'wood', 50);
    const q = quoteRepair(g.state, { uid })!;
    expect(q.workshop).toBe(true);
    expect(q.target).toBe(itemMax('axe', grade as 0));
    expect(q.cost.scrap).toBeGreaterThan(0);
    const scrap0 = g.state.inventory.find((r) => r.id === 'scrap' && r.uid === undefined)!.qty;
    g.command({ type: 'repairItem', uid, txId: 'r1' });
    g.command({ type: 'repairItem', uid, txId: 'r1' });
    expect(axe.dur).toBe(q.target);
    expect(g.state.inventory.find((r) => r.id === 'scrap' && r.uid === undefined)!.qty).toBe(scrap0 - q.cost.scrap!);
    expect(axe.uid).toBe(uid);
    expect(axe.g).toBe(grade);
  });
  it('missing materials: nothing is taken; field repair needs a kit and restores only up to 50 %', () => {
    const g = fresh();
    const axe = craftAxe(g);
    g.state.builds = g.state.builds.filter((b) => !b.id.startsWith('workbench'));
    axe.dur = 0;
    give(g, 'scrap', 50);
    give(g, 'wood', 50);
    let q = quoteRepair(g.state, { uid: axe.uid })!;
    expect(q.workshop).toBe(false);
    expect(q.reason).toBe('no_kit');
    g.command({ type: 'repairItem', uid: axe.uid, txId: 'f0' });
    expect(axe.dur).toBe(0);
    expect(g.state.inventory.find((r) => r.id === 'scrap')!.qty).toBe(50);
    give(g, 'repair_kit', 1);
    q = quoteRepair(g.state, { uid: axe.uid })!;
    expect(q.target).toBe(Math.floor(itemMax('axe', axe.g as 0) * 0.5));
    g.command({ type: 'repairItem', uid: axe.uid, txId: 'f1' });
    expect(axe.dur).toBe(q.target);
    expect(g.state.inventory.some((r) => r.id === 'repair_kit')).toBe(false);
  });
  it('a starting (uncrafted) tool is repairable too', () => {
    const g = fresh();
    bench(g);
    g.state.toolDurability.axe = 0;
    give(g, 'scrap', 20);
    give(g, 'wood', 20);
    g.command({ type: 'repairItem', tool: 'axe' as never, txId: 't1' });
    expect(g.state.toolDurability.axe).toBe(100);
  });
});

describe('B1 uid/g/dur survive every transfer; unique items never merge or duplicate', () => {
  const sig = (r: InvStack) => `${r.id}|${r.uid}|${r.g}|${r.dur}|${r.by ?? ''}`;
  function room(): RoomSim {
    const r = new RoomSim({ seed: 5 });
    r.join('dad', { profile: 'adult', char: 'hero' });
    r.join('jac', { profile: 'adult', char: 'jacqueline' });
    r.game.state.familyMode = true;
    return r;
  }
  const acct = (r: RoomSim, id: string) => (id === r.game.state.activeId ? r.game.state : r.game.state.slices[id]!);
  const place = (r: RoomSim, id: string, x: number, z: number) => {
    const p = acct(r, id).player.position;
    p.x = x;
    p.z = z;
  };
  const graded = (uid: string): InvStack => ({ id: 'trail_boots', qty: 1, g: 4, dur: 77, uid, by: 'dad' }) as never;
  const count = (r: RoomSim, uid: string) => allRows(r.game.state).filter((x) => x.uid === uid).length;

  it('exchange between two players: the Legendary boots arrive whole, once, even on a replayed confirm', () => {
    const r = room();
    place(r, 'dad', 100, 100);
    place(r, 'jac', 102, 100);
    const row = graded('x9001');
    acct(r, 'dad').inventory.push(row);
    const before = sig(row);
    r.command('dad', { type: 'exchangeOpen', with: 'jac', txId: 'o1' });
    const id = exchangeOf(r.game.state, 'dad')!.id;
    r.command('dad', { type: 'exchangeOffer', id, items: {}, coins: 0, uids: ['x9001'] } as never);
    const rev = r.game.state.market.trades[id]!.rev;
    r.command('dad', { type: 'exchangeConfirm', id, rev });
    r.command('jac', { type: 'exchangeConfirm', id, rev });
    r.command('jac', { type: 'exchangeConfirm', id, rev });
    const got = acct(r, 'jac').inventory.find((x) => x.uid === 'x9001')!;
    expect(sig(got)).toBe(before);
    expect(acct(r, 'dad').inventory.some((x) => x.uid === 'x9001')).toBe(false);
    expect(count(r, 'x9001')).toBe(1);
  });
  it('family store and parcel keep the item whole; txId replays do nothing', () => {
    const r = room();
    acct(r, 'dad').inventory.push(graded('x9002'));
    r.command('dad', { type: 'familyPut', uid: 'x9002', txId: 'fp' } as never);
    r.command('dad', { type: 'familyPut', uid: 'x9002', txId: 'fp' } as never);
    expect(count(r, 'x9002')).toBe(1);
    r.command('jac', { type: 'familyTake', uid: 'x9002', txId: 'ft' } as never);
    r.command('jac', { type: 'familyTake', uid: 'x9002', txId: 'ft' } as never);
    expect(sig(acct(r, 'jac').inventory.find((x) => x.uid === 'x9002')!)).toBe(sig(graded('x9002')));
    expect(count(r, 'x9002')).toBe(1);
    const v = r.game.state.villages[0]!;
    place(r, 'jac', v.center.x, v.center.z);
    place(r, 'dad', v.center.x, v.center.z);
    acct(r, 'jac').coins = 50;
    r.command('jac', { type: 'parcelSend', villageId: v.id, to: 'dad', item: '', qty: 1, uid: 'x9002', txId: 'ps' } as never);
    r.command('jac', { type: 'parcelSend', villageId: v.id, to: 'dad', item: '', qty: 1, uid: 'x9002', txId: 'ps' } as never);
    expect(count(r, 'x9002')).toBe(1);
    const pid = r.game.state.market.parcels.find((p) => p.row?.uid === 'x9002')!.id;
    r.command('dad', { type: 'parcelClaim', id: pid, txId: 'pc' });
    r.command('dad', { type: 'parcelClaim', id: pid, txId: 'pc' });
    expect(sig(acct(r, 'dad').inventory.find((x) => x.uid === 'x9002')!)).toBe(sig(graded('x9002')));
    expect(count(r, 'x9002')).toBe(1);
  });
  it('W1 chest put/take, drop/pickup, save/load and room reload keep uid/g/dur; two Legendary boots never merge', () => {
    const g = fresh();
    const p = g.state.player.position;
    g.state.builds.push({ uid: 'c1', id: 'crate', mat: 'wood', x: p.x + 1, y: p.y, z: p.z, rot: 0 } as never);
    g.state.inventory.push(graded('x1'), graded('x2'));
    g.command({ type: 'containerPut', uid: 'c1', item: 'trail_boots', qty: 1, itemUid: 'x1', txId: 'cp' } as never);
    g.command({ type: 'containerPut', uid: 'c1', item: 'trail_boots', qty: 1, itemUid: 'x1', txId: 'cp' } as never);
    const crate = g.state.builds.find((b) => b.uid === 'c1')!;
    expect(crate.store!.slots.filter((s) => s.uid === 'x1').length).toBe(1);
    g.command({ type: 'containerPut', uid: 'c1', item: 'trail_boots', qty: 1, itemUid: 'x2', txId: 'cp2' } as never);
    expect(crate.store!.slots.filter((s) => s.id === 'trail_boots').length).toBe(2); // not merged
    g.command({ type: 'containerTake', uid: 'c1', item: 'trail_boots', qty: 1, itemUid: 'x1', txId: 'ct' } as never);
    expect(sig(g.state.inventory.find((x) => x.uid === 'x1')!)).toBe(sig(graded('x1')));
    // drop + pickup
    g.command({ type: 'dropItem', uid: 'x1', txId: 'd1' } as never);
    expect(g.state.inventory.some((x) => x.uid === 'x1')).toBe(false);
    const d = g.state.drops!.find((x) => x.row?.uid === 'x1')!;
    for (let i = 0; i < 5000; i++) g.tick(0.05); // never expires
    expect(g.state.drops!.some((x) => x.row?.uid === 'x1')).toBe(true);
    p.x = d.x;
    p.z = d.z;
    g.tick(0.05);
    expect(sig(g.state.inventory.find((x) => x.uid === 'x1')!)).toBe(sig(graded('x1')));
    // equip, save code, load
    g.command({ type: 'equipUid', uid: 'x1' } as never);
    expect(g.state.equipQ!.feet!.uid).toBe('x1');
    const g3 = fresh();
    applySaveBlob(g3.state, deserializeSave(serializeState(g.state))!);
    expect(g3.state.equipQ!.feet).toEqual(g.state.equipQ!.feet);
    expect(g3.state.inventory.filter((x) => x.uid).map(sig).sort()).toEqual(g.state.inventory.filter((x) => x.uid).map(sig).sort());
    const g2 = fresh();
    expect(g2.deserialize(g.serialize())).toBe(true);
    expect(g2.state.equipQ!.feet).toEqual(g.state.equipQ!.feet);
    expect(g2.state.builds.find((b) => b.uid === 'c1')!.store!.slots.find((s) => s.uid === 'x2')).toEqual(graded('x2'));
  });
});
