/**
 * ITEMS W2-07 stage 4 — the first hour's economy survives a save → load (solo save code) and a room snapshot → new room
 * with leave / rejoin (the hub's restart path), in a v2 world:
 *   - every coin, unit and uid is where it was (ledger equal), treasuries and village stock too;
 *   - a sale / buy replayed after the reload (same txId) pays nothing (the replay guard is saved);
 *   - a craft queued before the save finishes once after it (inputs not taken twice, one output);
 *   - a hammer crafted after the reload gets a fresh uid (the item counter is saved: no duplicate uid);
 *   - an offline member's purse and bag are untouched while the other one trades.
 */
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import { serializeState, deserializeSave, applySaveBlob } from '../shared/save.ts';
import { ledger, ledgerDiff, checkInvariants } from '../shared/invariants.ts';
import { villageMarket } from '../shared/market.ts';
import { RoomSim } from '../server/world/room-sim.ts';
import { guardSaveBlob } from '../shared/migrate/items-save-guard.ts';
import { decodeSaveCode } from '../shared/save.ts';
import type { GameState, InvStack } from '../shared/types.ts';

type Game = ReturnType<typeof createGame>;
const q = (s: GameState, id: string) => s.inventory.filter((r) => r.id === id).reduce((a, r) => a + r.qty, 0);
const at = (s: GameState, vid: string) => {
  const v = s.villages.find((o) => o.id === vid)!;
  s.player.position.x = v.center.x;
  s.player.position.z = v.center.z;
};
const villages = (s: GameState) => s.villages.map((v) => ({ id: v.id, coins: Math.round(v.stock.coins * 1e6) / 1e6, wood: v.stock.wood, tools: v.stock.tools, food: v.stock.food }));
const uids = (inv: readonly InvStack[]) => inv.filter((r) => r.uid).map((r) => r.uid!).sort();

/** The first hour's trades on a game: a partial wood sale at Meadow, a hammer crafted and sold at Lakeside, food bought. */
function trade(g: Game, tag: string, step: (dt: number) => void) {
  const s = g.state;
  at(s, 'meadow');
  g.command({ type: 'villageTrade', villageId: 'meadow', side: 'sell', key: 'wood', amount: 10, txId: `${tag}:w`, upTo: true } as never);
  g.command({ type: 'craftQueue', recipeId: 'craft_plank', qty: 1 } as never);
  for (let i = 0; i < 40 && q(s, 'plank') < 2; i++) step(0.25);
  g.command({ type: 'craftQueue', recipeId: 'craft_hammer', qty: 1 } as never);
  for (let i = 0; i < 40 && s.inventory.filter((r) => r.id === 'hammer').length < 2; i++) step(0.25);
  at(s, 'lakeside');
  g.command({ type: 'villageTrade', villageId: 'lakeside', side: 'sell', key: 'tools', amount: 1, txId: `${tag}:h`, upTo: true } as never);
  g.command({ type: 'villageTrade', villageId: 'lakeside', side: 'buy', key: 'food', amount: 2, txId: `${tag}:f` } as never);
}

function replayAll(g: Game, tag: string) {
  const s = g.state;
  at(s, 'meadow');
  g.command({ type: 'villageTrade', villageId: 'meadow', side: 'sell', key: 'wood', amount: 10, txId: `${tag}:w`, upTo: true } as never);
  at(s, 'lakeside');
  g.command({ type: 'villageTrade', villageId: 'lakeside', side: 'sell', key: 'tools', amount: 1, txId: `${tag}:h`, upTo: true } as never);
  g.command({ type: 'villageTrade', villageId: 'lakeside', side: 'buy', key: 'food', amount: 2, txId: `${tag}:f` } as never);
}

describe('W2-07 s4: the first hour survives save / load and rejoin', () => {
  for (const family of [true, false]) {
    it(`solo save code (${family ? 'Family' : 'Classic'}): ledger, replay guard, queued craft, fresh uids`, () => {
      const g = createGame({ seed: 42, worldV: 2, mapId: 'moontrail' } as never);
      g.tick(0.1);
      g.state.familyMode = family;
      const c0 = g.state.coins;
      trade(g, 'solo', (dt) => g.tick(dt));
      expect(g.state.coins).toBeGreaterThan(c0); // the sales paid
      expect(villageMarket(g.state, 'lakeside')!.stock.tools).toBeGreaterThan(0);
      // a plank craft queued right before the save
      const wood0 = q(g.state, 'wood');
      const plank0 = q(g.state, 'plank');
      expect(g.command({ type: 'craftQueue', recipeId: 'craft_plank', qty: 1 } as never)).toBeTruthy();
      g.tick(0.1);
      const L0 = ledger(g.state);
      const V0 = villages(g.state);
      const coins0 = g.state.coins;
      const U0 = uids(g.state.inventory);
      const code = serializeState(g.state);

      const h = createGame({ seed: 42, worldV: 2, mapId: 'moontrail' } as never);
      h.tick(0.1);
      const blob = deserializeSave(code);
      expect(blob).not.toBeNull();
      applySaveBlob(h.state, blob!);
      const s = h.state;
      expect(s.coins).toBe(coins0);
      expect(JSON.stringify(villages(s))).toBe(JSON.stringify(V0));
      expect(uids(s.inventory)).toEqual(U0);
      expect(ledgerDiff(L0, ledger(s))).toEqual([]);
      expect(checkInvariants(s)).toEqual([]);
      // replays after the reload: nothing moves
      const L1 = ledger(s);
      const c1 = s.coins;
      replayAll(h, 'solo');
      expect(s.coins).toBe(c1);
      expect(ledgerDiff(L1, ledger(s))).toEqual([]);
      // the queued plank finishes once: one wood taken in all, one batch out
      for (let i = 0; i < 40 && q(s, 'plank') < plank0 + 2; i++) h.tick(0.25);
      h.tick(3);
      expect(q(s, 'plank') - plank0).toBe(2);
      expect(wood0 - q(s, 'wood')).toBe(1);
      // a hammer crafted after the reload gets a uid nobody has
      const before = new Set(uids(s.inventory));
      const sold = new Set(s.market.uidOut ?? []);
      h.command({ type: 'craftQueue', recipeId: 'craft_hammer', qty: 1 } as never);
      for (let i = 0; i < 40 && uids(s.inventory).length === before.size; i++) h.tick(0.25);
      const fresh = uids(s.inventory).filter((u) => !before.has(u));
      expect(fresh.length).toBe(1);
      expect(sold.has(fresh[0]!)).toBe(false);
      expect(checkInvariants(s)).toEqual([]);
    });
  }

  it('room snapshot → new room, leave / rejoin: both members keep everything, replays pay nothing', () => {
    const r = new RoomSim({ seed: 42, worldV: 2 });
    expect(r.join('dad', { profile: 'adult', char: 'hero' })).toBe(true);
    expect(r.join('kid', { profile: 'child', char: 'hero' })).toBe(true);
    r.advance(0.2);
    const run = (id: string, c: unknown) => r.command(id, c as never);
    const step = (dt: number) => r.advance(dt);
    // dad trades (the kid is online too, then goes offline)
    const st = () => r.game.state;
    const place = (id: string, vid: string) => {
      const v = st().villages.find((o) => o.id === vid)!;
      r.place(id, v.center.x, v.center.z);
    };
    place('dad', 'meadow');
    run('dad', { type: 'villageTrade', villageId: 'meadow', side: 'sell', key: 'wood', amount: 10, txId: 'room:w', upTo: true });
    run('dad', { type: 'craftQueue', recipeId: 'craft_plank', qty: 1 });
    for (let i = 0; i < 40; i++) step(0.25);
    run('dad', { type: 'craftQueue', recipeId: 'craft_hammer', qty: 1 });
    for (let i = 0; i < 40; i++) step(0.25);
    place('dad', 'lakeside');
    run('dad', { type: 'villageTrade', villageId: 'lakeside', side: 'sell', key: 'tools', amount: 1, txId: 'room:h', upTo: true });
    place('kid', 'lakeside');
    run('kid', { type: 'villageTrade', villageId: 'lakeside', side: 'buy', key: 'food', amount: 1, txId: 'room:kf' });
    r.leave('kid');
    step(0.2);
    const purse = (id: string) => {
      const p = st().players[id] as unknown as { coins?: number };
      const sl = st().slices?.[id] as unknown as { coins?: number; inventory?: InvStack[] } | undefined;
      return { coins: id === st().activeId ? st().coins : (sl?.coins ?? p.coins), bag: JSON.stringify(id === st().activeId ? st().inventory : sl?.inventory) };
    };
    const kid0 = purse('kid');
    // the kid is offline: dad's trades do not touch the kid's purse or bag
    run('dad', { type: 'villageTrade', villageId: 'lakeside', side: 'buy', key: 'food', amount: 1, txId: 'room:df' });
    expect(purse('kid')).toEqual(kid0);
    const L0 = ledger(st());
    const V0 = villages(st());
    const dad0 = purse('dad');
    const snap = r.save();
    r.dispose();

    const r2 = new RoomSim({ seed: 42, worldV: 2, save: snap });
    expect(r2.loadFailed).toBe(false);
    expect(r2.join('dad', { profile: 'adult', char: 'hero' })).toBe(true);
    const st2 = () => r2.game.state;
    expect(ledgerDiff(L0, ledger(st2()))).toEqual([]);
    expect(villages(st2())).toEqual(V0);
    expect(st2().coins).toBe(dad0.coins);
    // replays after the restart: nothing moves (dad's and the kid's)
    const L1 = ledger(st2());
    const lake = st2().villages.find((o) => o.id === 'lakeside')!;
    r2.place('dad', lake.center.x, lake.center.z);
    r2.command('dad', { type: 'villageTrade', villageId: 'lakeside', side: 'sell', key: 'tools', amount: 1, txId: 'room:h', upTo: true } as never);
    r2.command('dad', { type: 'villageTrade', villageId: 'lakeside', side: 'buy', key: 'food', amount: 1, txId: 'room:df' } as never);
    expect(ledgerDiff(L1, ledger(st2()))).toEqual([]);
    // the kid rejoins: purse and bag as they left
    expect(r2.join('kid', { profile: 'child', char: 'hero' })).toBe(true);
    const kid = st2().slices?.[('kid')] as unknown as { coins?: number; inventory?: InvStack[] } | undefined;
    const kidCoins = st2().activeId === 'kid' ? st2().coins : kid?.coins;
    expect(kidCoins).toBe(kid0.coins);
    r2.command('kid', { type: 'villageTrade', villageId: 'lakeside', side: 'buy', key: 'food', amount: 1, txId: 'room:kf' } as never);
    expect(ledgerDiff(L1, ledger(st2()))).toEqual([]);
    expect(checkInvariants(st2())).toEqual([]);
    r2.dispose();
  });

  for (const worldV of [1, 2] as const) {
    it(`v${worldV}: a village whose project is finished (project = null) does not reset every village on load`, () => {
      const g = createGame({ seed: 7, mapId: 'moontrail', ...(worldV === 2 ? { worldV: 2 } : {}) } as never);
      g.tick(0.1);
      const s = g.state;
      for (const v of s.villages) v.project = null; // as villages/sim.ts leaves it when a project completes
      s.villages[0]!.stock.coins = 3;
      s.villages[0]!.stock.wood = 37;
      const parsed = JSON.parse(decodeSaveCode(serializeState(s)));
      expect(guardSaveBlob(parsed)!.dropped).toEqual([]);
      const h = createGame({ seed: 7, mapId: 'moontrail', ...(worldV === 2 ? { worldV: 2 } : {}) } as never);
      h.tick(0.1);
      h.command({ type: 'importSave', code: serializeState(s), silent: true } as never);
      expect(h.state.villages[0]!.stock.coins).toBe(3);
      expect(h.state.villages[0]!.stock.wood).toBe(37);
      expect(h.state.villages.every((v) => v.project === null)).toBe(true);
    });
  }
  it('a broken village (stock not a record) still regenerates the world lists', () => {
    const g = createGame({ seed: 7, worldV: 2, mapId: 'moontrail' } as never);
    g.tick(0.1);
    const parsed = JSON.parse(decodeSaveCode(serializeState(g.state)));
    parsed.state.villages[1].stock = [1, 2];
    expect(guardSaveBlob(parsed)!.dropped).toContain('villages (regenerated)');
    const p2 = JSON.parse(decodeSaveCode(serializeState(g.state)));
    p2.state.villages[1].project = 'x';
    expect(guardSaveBlob(p2)!.dropped).toContain('villages (regenerated)'); // only null is allowed in place of a project
    const p3 = JSON.parse(decodeSaveCode(serializeState(g.state)));
    if (p3.state.caravans?.[0]) {
      p3.state.caravans[0].cargo = null; // a caravan's cargo is never null (only an NPC's is)
      expect(guardSaveBlob(p3)!.dropped).toContain('caravans (regenerated)');
    }
  });
});
