/**
 * ITEMS W2-07 stage 8 (packet step 7) — the whole first-hour route replayed after every W2-07 fix, as ONE run through the
 * game's own commands (look / move walks, held action, craftQueue, villageTrade), a new v2 world (seed 42), Family and
 * Classic, off-season and in the harvest festival:
 *   gather wood → planks → walk to the nearest village → sell 10 wood «up to the treasury» (s2: the price the market row
 *   shows for the part that fits is exactly what is paid) → buy food at the shown price (s5) → craft a hammer → walk to
 *   the next village that can pay → sell it (s3: the crafted, like-new one goes; the starting hammer stays) →
 *   save code → load into a new game (s4) → every txId replayed pays nothing → walk on and sell again.
 * Over the whole run: no coin made or lost anywhere (player + villages + …), items move only by gather / craft / trade /
 * village production, uids stay unique.
 */
import { describe, it, expect, afterEach, vi } from 'vitest';
import { createGame } from '../shared/index.ts';
import { serializeState, deserializeSave, applySaveBlob } from '../shared/save.ts';
import { ledger, ledgerDiff, checkInvariants } from '../shared/invariants.ts';
import { buyNow, marketBonus, quoteAt, sellFit, sellNow, villageMarket } from '../shared/market.ts';
import { signposts, SIGNPOST_USE_RADIUS } from '../shared/travel.ts';
import type { GameState } from '../shared/types.ts';

type Game = ReturnType<typeof createGame>;
const q = (s: GameState, id: string) => s.inventory.filter((r) => r.id === id).reduce((a, r) => a + r.qty, 0);
const uids = (s: GameState) => s.inventory.filter((r) => r.uid).map((r) => r.uid!);

function walker(g: Game) {
  const s = () => g.state;
  return (x: number, z: number, stop: number) => {
    let best = 1e9;
    let stuck = 0;
    for (let i = 0; i < 6000; i++) {
      const p = s().player.position;
      const d = Math.hypot(x - p.x, z - p.z);
      if (d < stop) break;
      if (d < best - 0.05) {
        best = d;
        stuck = 0;
      } else if (++stuck > 80) throw new Error(`stuck ${d.toFixed(1)} m`);
      g.command({ type: 'look', yaw: Math.atan2(-(x - p.x), -(z - p.z)), pitch: 0 } as never);
      g.command({ type: 'move', x: 0, z: -1 } as never);
      g.tick(0.1);
    }
    g.command({ type: 'move', x: 0, z: 0 } as never);
    g.tick(0.6);
  };
}
const nearest = (s: GameState, ok: (id: string) => boolean = () => true) => {
  const p = s.player.position;
  return [...s.villages].filter((v) => ok(v.id)).sort((a, b) => Math.hypot(a.center.x - p.x, a.center.z - p.z) - Math.hypot(b.center.x - p.x, b.center.z - p.z))[0]!;
};

function route(family: boolean) {
  const g = createGame({ seed: 42, worldV: 2, mapId: 'moontrail' } as never);
  g.tick(0.1);
  const s = g.state;
  s.familyMode = family;
  const walk = walker(g);
  const L0 = ledger(s);
  const coins0 = L0.coins;
  const tx: string[] = [];
  const trade = (c: Record<string, unknown>) => {
    tx.push(c.txId as string);
    g.command({ type: 'villageTrade', ...c } as never);
  };
  // gather: the nearest tree outside the camp sign's reach, with the starting axe
  const sign = signposts(s).find((p) => p.id === 'camp')!;
  const p = s.player.position;
  const tree = s.resources.filter((r) => r.kind === 'tree' && r.hp > 0 && Math.hypot(r.x - sign.x, r.z - sign.z) > SIGNPOST_USE_RADIUS + 2).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]!;
  walk(tree.x, tree.z, 1.6);
  g.command({ type: 'look', yaw: Math.atan2(-(tree.x - s.player.position.x), -(tree.z - s.player.position.z)), pitch: 0 } as never);
  g.command({ type: 'hotbar', slot: 0 } as never);
  const w0 = q(s, 'wood');
  for (let n = 0; n < 400 && tree.hp > 0; n++) {
    g.command({ type: 'action' } as never);
    g.tick(0.1);
  }
  const gathered = q(s, 'wood') - w0;
  g.command({ type: 'craftQueue', recipeId: 'craft_plank', qty: 2 } as never);
  for (let i = 0; i < 200 && q(s, 'plank') < 4; i++) g.tick(0.25);
  // village 1: sell 10 wood up to the treasury, at the shown price
  const v1 = nearest(s);
  walk(v1.center.x, v1.center.z, v1.radius * 0.5);
  const m1 = villageMarket(s, v1.id)!;
  const bonus = () => marketBonus(s);
  const fit = sellFit(m1, 'wood', 10, bonus(), quoteAt(s));
  const shownSell = sellNow(m1, 'wood', fit, bonus(), quoteAt(s));
  let c = s.coins;
  let wood = q(s, 'wood');
  trade({ villageId: v1.id, side: 'sell', key: 'wood', amount: 10, txId: 'r:1', upTo: true });
  const sale1 = { fit, shown: shownSell, paid: s.coins - c, sold: wood - q(s, 'wood') };
  const shownBuy = buyNow(m1, 'food', 2, bonus(), quoteAt(s));
  c = s.coins;
  trade({ villageId: v1.id, side: 'buy', key: 'food', amount: 2, txId: 'r:2' });
  const buy = { shown: shownBuy, paid: c - s.coins };
  // a hammer from the planks; the starting hammer (worn in by nothing yet) is also in the bag
  const hamUids0 = s.inventory.filter((r) => r.id === 'hammer').map((r) => r.uid);
  g.command({ type: 'craftQueue', recipeId: 'craft_hammer', qty: 1 } as never);
  for (let i = 0; i < 100 && q(s, 'hammer') < hamUids0.length + 1; i++) g.tick(0.25);
  const crafted = s.inventory.find((r) => r.id === 'hammer' && !hamUids0.includes(r.uid))!;
  // village 2: the nearest one whose treasury pays for a hammer
  const v2 = nearest(s, (id) => id !== v1.id && villageMarket(s, id)!.stock.coins >= sellNow(villageMarket(s, id)!, 'tools', 1, bonus(), quoteAt(s)));
  walk(v2.center.x, v2.center.z, v2.radius * 0.5);
  const m2 = villageMarket(s, v2.id)!;
  const shownTool = sellNow(m2, 'tools', 1, bonus(), quoteAt(s));
  c = s.coins;
  trade({ villageId: v2.id, side: 'sell', key: 'tools', amount: 1, txId: 'r:3', upTo: true });
  const tool = { shown: shownTool, paid: s.coins - c, craftedGone: !s.inventory.some((r) => r.uid === crafted.uid), startKept: hamUids0.every((u) => s.inventory.some((r) => r.uid === u)) };
  g.tick(0.1);
  const midDiff = ledgerDiff(L0, ledger(s), { allow: ['wood', 'plank', 'sawdust', 'meat', 'hide', 'hammer', 'stone', 'fiber'] });
  // save → load into a new game
  const Lsave = ledger(s);
  const code = serializeState(s);
  const h = createGame({ seed: 42, worldV: 2, mapId: 'moontrail' } as never);
  h.tick(0.1);
  applySaveBlob(h.state, deserializeSave(code)!);
  const t = h.state;
  const loadDiff = ledgerDiff(Lsave, ledger(t));
  // every txId replayed: nothing moves (wherever the player stands)
  const Lr = ledger(t);
  for (const [i, id] of tx.entries()) {
    const v = i < 2 ? v1.id : v2.id;
    const vv = t.villages.find((o) => o.id === v)!;
    t.player.position.x = vv.center.x;
    t.player.position.z = vv.center.z;
    h.command({ type: 'villageTrade', villageId: v, side: i === 1 ? 'buy' : 'sell', key: i === 1 ? 'food' : i === 0 ? 'wood' : 'tools', amount: i === 0 ? 10 : i === 1 ? 2 : 1, txId: id, upTo: true } as never);
  }
  const replayDiff = ledgerDiff(Lr, ledger(t));
  // walk on to a third village and sell the rest of the wood up to its treasury
  const walk2 = walker(h);
  const v3 = nearest(t, (id) => id !== v1.id && id !== v2.id);
  walk2(v3.center.x, v3.center.z, v3.radius * 0.5);
  c = t.coins;
  wood = q(t, 'wood');
  h.command({ type: 'villageTrade', villageId: v3.id, side: 'sell', key: 'wood', amount: 5, txId: 'r:4', upTo: true } as never);
  const sale3 = { paid: t.coins - c, sold: wood - q(t, 'wood') };
  h.tick(0.1);
  const L9 = ledger(t);
  return { gathered, v: [v1.id, v2.id, v3.id], sale1, buy, tool, sale3, midDiff, loadDiff, replayDiff, coins0, coins9: L9.coins, inv: checkInvariants(t), uidsUnique: new Set(uids(t)).size === uids(t).length };
}

afterEach(() => vi.useRealTimers());

describe('W2-07 s8: the whole first-hour route after every fix, one ledger', () => {
  for (const [season, date] of [['off-season', '2026-06-10T12:00:00Z'], ['harvest festival', '2026-09-20T12:00:00Z']] as const)
    for (const family of [true, false])
      it(`${family ? 'Family' : 'Classic'}, ${season}`, () => {
        vi.useFakeTimers({ now: new Date(date), toFake: ['Date'] });
        const r = route(family);
        expect(r.gathered).toBeGreaterThan(0);
        // village 1: the part that fits is sold, at exactly the shown price, paid by the treasury
        expect(r.sale1.fit).toBeGreaterThan(0);
        expect(r.sale1.sold).toBe(r.sale1.fit);
        expect(r.sale1.paid).toBe(r.sale1.shown);
        expect(r.buy.paid).toBe(r.buy.shown);
        // village 2: the crafted hammer is the one sold; the starting hammer stays in the bag
        expect(r.tool.paid).toBe(r.tool.shown);
        expect(r.tool.paid).toBeGreaterThan(0);
        expect(r.tool.craftedGone).toBe(true);
        expect(r.tool.startKept).toBe(true);
        expect(r.midDiff).toEqual([]);
        // save → load: everything where it was; replays pay nothing
        expect(r.loadDiff).toEqual([]);
        expect(r.replayDiff).toEqual([]);
        // village 3 after the reload still trades
        expect(r.sale3.sold).toBeGreaterThan(0);
        expect(r.sale3.paid).toBeGreaterThan(0);
        expect(new Set(r.v).size).toBe(3);
        // no coin made or lost over the whole route
        expect(r.coins9).toBeCloseTo(r.coins0, 6);
        expect(r.inv).toEqual([]);
        expect(r.uidsUnique).toBe(true);
      });
});
