/**
 * ITEMS W2-07 ECON-FIRST-HOUR stage 1 — the real first session as a receipt, through the game's own commands only:
 * a new v2 world (seed 42, Moontrail, the client's default), Family and Classic:
 *   1. start: bag, purse (MEMBER_START), village treasuries;
 *   2. walk (move/look commands, no teleport) to the nearest tree / stone / fibre outside the camp sign's reach and
 *      gather with the starting axe / pick / sickle (action);
 *   3. craft planks from the gathered wood (craftQueue, timed), the inputs are spent (sawdust is the saw's by-product);
 *   4. walk to Meadow (the nearest village) and sell raw wood at its market: the village pays from its treasury
 *      (an over-large batch is refused whole, nothing moves), then buy food;
 *   5. a replayed sale (same txId) pays nothing; coins are conserved over the whole run (ledger: player + villages + …),
 *      items change only by gathering, crafting, the village's own production and the trade.
 *   6. (stage 3) craft a hammer from the planks + stone and sell it as «tools»: earned coins above the raw inputs' price.
 * UPDATE_RECEIPT=1 writes docs/econ/first-hour-receipt.json from this run (prices follow the seasonal calendar: dated).
 */
import { describe, it, expect } from 'vitest';
import { writeFileSync, mkdirSync } from 'node:fs';
import { createGame } from '../shared/index.ts';
import { ledger, ledgerDiff } from '../shared/invariants.ts';
import { signposts, SIGNPOST_USE_RADIUS } from '../shared/travel.ts';
import { MEMBER_START } from '../shared/start-capital.ts';
import { sellQuote, villageMarket } from '../shared/market.ts';
import type { GameEvent } from '../shared/types.ts';
import { RECIPES } from '../shared/data.ts';

const PLANK = RECIPES.find((r) => r.id === 'craft_plank')!;

type Game = ReturnType<typeof createGame>;
interface Step {
  step: string;
  t: number;
  cmds: number;
  coins: number;
  note?: string;
}

function session(family: boolean) {
  const g: Game = createGame({ seed: 42, worldV: 2, mapId: 'moontrail' } as never);
  g.tick(0.1);
  const s = g.state;
  s.familyMode = family;
  let t = 0;
  let cmds = 0;
  const steps: Step[] = [];
  const cmd = (c: unknown) => {
    cmds++;
    return g.command(c as never);
  };
  const tick = (dt: number) => {
    g.tick(dt);
    t += dt;
  };
  const q = (id: string) => s.inventory.filter((r) => r.id === id).reduce((a, r) => a + r.qty, 0);
  const log = (step: string, note?: string) => steps.push({ step, t: Math.round(t), cmds, coins: s.coins, ...(note ? { note } : {}) });
  /** Walk like a thumbstick: face the target, push forward, stop when close (yaw 0 + forward = −z). */
  const walk = (x: number, z: number, stop: number): number => {
    const t0 = t;
    let best = 1e9;
    let stuck = 0;
    for (let i = 0; i < 6000; i++) {
      const p = s.player.position;
      const d = Math.hypot(x - p.x, z - p.z);
      if (d < stop) break;
      if (d < best - 0.05) {
        best = d;
        stuck = 0;
      } else if (++stuck > 80) throw new Error(`stuck ${d.toFixed(1)} m from ${x.toFixed(0)},${z.toFixed(0)}`);
      cmd({ type: 'look', yaw: Math.atan2(-(x - p.x), -(z - p.z)), pitch: 0 });
      cmd({ type: 'move', x: 0, z: -1 });
      tick(0.1);
    }
    cmd({ type: 'move', x: 0, z: 0 });
    tick(0.6); // come to a stop: a sliding player cancels the gathering work
    return t - t0;
  };
  return { g, s, steps, cmd, tick, q, log, walk, get t() { return t; } };
}

function run(family: boolean) {
  const x = session(family);
  const { g, s, cmd, tick, q, log, walk } = x;
  const start = { coins: s.coins, bag: Object.fromEntries(s.inventory.map((r) => [r.id, r.qty])), hotbar: [...(s as unknown as { hotbar: string[] }).hotbar] };
  const L0 = ledger(s);
  log('start', `bag ${JSON.stringify(start.bag)}`);
  const sign = signposts(s).find((p) => p.id === 'camp')!;
  const gained: Record<string, number> = {};
  for (const [kind, slot, item] of [['tree', 0, 'wood'], ['stone', 1, 'stone'], ['fiber', 2, 'fiber']] as const) {
    const p = s.player.position;
    const node = s.resources
      .filter((r) => r.kind === kind && r.hp > 0 && Math.hypot(r.x - sign.x, r.z - sign.z) > SIGNPOST_USE_RADIUS + 2)
      .sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]!;
    walk(node.x, node.z, 1.6);
    cmd({ type: 'closePanel' });
    cmd({ type: 'look', yaw: Math.atan2(-(node.x - s.player.position.x), -(node.z - s.player.position.z)), pitch: 0 });
    cmd({ type: 'hotbar', slot });
    const before = q(item);
    for (let n = 0; n < 400 && node.hp > 0; n++) {
      cmd({ type: 'action' }); // hold = continuous work
      tick(0.1);
    }
    gained[item] = q(item) - before;
    log(`gather ${item}`, `+${gained[item]}`);
  }
  // craft: two plank batches from the gathered wood (timed queue)
  const wood0 = q('wood');
  const plank0 = q('plank');
  cmd({ type: 'craftQueue', recipeId: 'craft_plank', qty: 2 });
  for (let i = 0; i < 200 && q('plank') < plank0 + 2 * PLANK.qty; i++) tick(0.25);
  const crafted = { plank: q('plank') - plank0, woodSpent: wood0 - q('wood') };
  log('craft plank', `+${crafted.plank} plank, −${crafted.woodSpent} wood`);
  // walk to the nearest village market
  const p = s.player.position;
  const v = [...s.villages].sort((a, b) => Math.hypot(a.center.x - p.x, a.center.z - p.z) - Math.hypot(b.center.x - p.x, b.center.z - p.z))[0]!;
  const dist = Math.round(Math.hypot(v.center.x - p.x, v.center.z - p.z));
  const walkSecs = Math.round(walk(v.center.x, v.center.z, v.radius * 0.5));
  log(`walk to ${v.id}`, `${dist} m`);
  const m = villageMarket(s, v.id)!;
  const ev = () => g.drainEvents().filter((e: GameEvent) => e.type === 'toast').map((e) => (e as { key: string }).key);
  ev();
  // a batch bigger than the treasury: refused whole, nothing moves
  const big = [10, 20, 30].find((n) => sellQuote(m, 'wood', n) > m.stock.coins && q('wood') >= n);
  let refused: { n: number; quote: number; treasury: number; toasts: string[] } | null = null;
  if (big) {
    const c0 = s.coins;
    const w0 = q('wood');
    const quote = sellQuote(m, 'wood', big);
    const treasury = Math.floor(m.stock.coins);
    cmd({ type: 'villageTrade', villageId: v.id, side: 'sell', key: 'wood', amount: big, txId: 'w207:1' });
    refused = { n: big, quote, treasury, toasts: ev() };
    expect(s.coins).toBe(c0);
    expect(q('wood')).toBe(w0);
  }
  // the first honest coin: 5 wood
  const tre0 = m.stock.coins;
  const c1 = s.coins;
  cmd({ type: 'villageTrade', villageId: v.id, side: 'sell', key: 'wood', amount: 5, txId: 'w207:2' });
  const sale = { n: 5, coins: s.coins - c1, fromTreasury: Math.round(tre0 - m.stock.coins), toasts: ev() };
  log('sell 5 wood', `+${sale.coins}`);
  // replay the same sale: nothing
  const w1 = q('wood');
  const c2 = s.coins;
  cmd({ type: 'villageTrade', villageId: v.id, side: 'sell', key: 'wood', amount: 5, txId: 'w207:2' });
  const replay = { coins: s.coins - c2, wood: q('wood') - w1 };
  // buy food
  const meat0 = q('meat');
  const c3 = s.coins;
  cmd({ type: 'villageTrade', villageId: v.id, side: 'buy', key: 'food', amount: 2, txId: 'w207:3' });
  const buy = { n: q('meat') - meat0, coins: c3 - s.coins, toasts: ev() };
  log('buy 2 food', `−${buy.coins}`);
  // stage 3: earned coins from a crafted good — a hammer (2 plank + 2 stone, no station) sold as «tools»
  const HAM = RECIPES.find((r) => r.id === 'craft_hammer')!;
  const hc = HAM.cost as Record<string, number>;
  const h0 = q('hammer');
  const pl0 = q('plank');
  const st0 = q('stone');
  cmd({ type: 'craftQueue', recipeId: 'craft_hammer', qty: 1 });
  for (let i = 0; i < 100 && q('hammer') < h0 + 1; i++) tick(0.25);
  const madeHammer = { hammer: q('hammer') - h0, plank: pl0 - q('plank'), stone: st0 - q('stone') };
  log('craft hammer', `−${madeHammer.plank} plank −${madeHammer.stone} stone`);
  // Meadow's treasury is nearly spent by the wood sale (finding 3): it refuses the hammer, nothing moves
  const sellHammer = (vid: string, tx: string) => {
    const mm = villageMarket(s, vid)!;
    const out = { village: vid, rawIn: sellQuote(mm, 'wood', Math.ceil(hc.plank! / PLANK.qty)) + sellQuote(mm, 'stone', hc.stone!), quoteOut: sellQuote(mm, 'tools', 1), treasury: Math.floor(mm.stock.coins) };
    const c = s.coins;
    const tre = mm.stock.coins;
    const hb = q('hammer');
    cmd({ type: 'villageTrade', villageId: vid, side: 'sell', key: 'tools', amount: 1, txId: tx, upTo: true });
    return { ...out, coins: s.coins - c, fromTreasury: Math.round(tre - mm.stock.coins), hammers: hb - q('hammer'), toasts: ev() };
  };
  const firstTry = sellHammer(v.id, 'w207:4');
  // so the hammer goes to the nearest village that can pay for it: a second walk
  const here = s.player.position;
  const v2 = [...s.villages]
    .filter((o) => o.id !== v.id && villageMarket(s, o.id)!.stock.coins >= sellQuote(villageMarket(s, o.id)!, 'tools', 1))
    .sort((a, b) => Math.hypot(a.center.x - here.x, a.center.z - here.z) - Math.hypot(b.center.x - here.x, b.center.z - here.z))[0]!;
  const dist2 = Math.round(Math.hypot(v2.center.x - here.x, v2.center.z - here.z));
  const walk2 = Math.round(walk(v2.center.x, v2.center.z, v2.radius * 0.5));
  log(`walk to ${v2.id}`, `${dist2} m`);
  const craftSale = { ...sellHammer(v2.id, 'w207:5'), dist: dist2, walkSecs: walk2, firstTry };
  log(`sell hammer at ${v2.id}`, `+${craftSale.coins} (its raw inputs would fetch ${craftSale.rawIn})`);
  tick(0.1);
  // village sims produce food / hides on their own; everything else changes only by gather / craft / trade
  const diff = ledgerDiff(L0, ledger(s), { allow: ['wood', 'stone', 'fiber', 'plank', 'sawdust', 'meat', 'hide', 'hammer'] });
  return { start, gained, crafted, village: v.id, dist, walkSecs, refused, sale, replay, buy, madeHammer, craftSale, diff, steps: x.steps, t: Math.round(x.t), L0, L1: ledger(s) };
}

describe('W2-07 first hour: real commands, honest coins', () => {
  for (const family of [true, false]) {
    const mode = family ? 'Family' : 'Classic';
    it(`${mode}: start → gather → craft → walk → sell → buy, coins conserved`, () => {
      const r = run(family);
      // start: own purse, the starting tools on the hotbar
      expect(r.start.coins).toBe(MEMBER_START);
      expect(r.start.hotbar.slice(0, 3)).toEqual(['axe', 'pick', 'sickle']);
      // gathering with the starting tools gives each raw material
      for (const k of ['wood', 'stone', 'fiber']) expect(r.gained[k], k).toBeGreaterThan(0);
      // crafting spends its inputs
      expect(r.crafted.plank).toBe(2 * PLANK.qty);
      expect(r.crafted.woodSpent).toBe(2 * (PLANK.cost as Record<string, number>).wood!);
      // the nearest village is Meadow, a walk of a few hundred metres
      expect(r.village).toBe('meadow');
      expect(r.dist).toBeGreaterThan(200);
      expect(r.walkSecs).toBeLessThan(180);
      // an over-large batch is refused with a clear toast, nothing moves (checked inside run)
      if (r.refused) expect(r.refused.toasts).toContain('toast.market_no_coins');
      // the first coins come from the village treasury, coin for coin
      expect(r.sale.coins).toBeGreaterThan(0);
      expect(r.sale.fromTreasury).toBe(r.sale.coins);
      expect(r.sale.toasts).toContain('toast.market_sold');
      // a replayed sale pays nothing and takes nothing
      expect(r.replay).toEqual({ coins: 0, wood: 0 });
      // food bought for coins
      expect(r.buy.n).toBe(2);
      expect(r.buy.coins).toBeGreaterThan(0);
      // stage 3: a crafted hammer sells for earned coins, more than its raw inputs would fetch (value added by crafting)
      expect(r.madeHammer).toEqual({ hammer: 1, plank: 2, stone: 2 });
      expect(r.craftSale.hammers).toBe(1);
      expect(r.craftSale.coins).toBe(r.craftSale.quoteOut);
      expect(r.craftSale.fromTreasury).toBe(r.craftSale.coins);
      expect(r.craftSale.coins).toBeGreaterThan(r.craftSale.rawIn);
      expect(r.craftSale.toasts).toContain('toast.market_sold');
      // Meadow, drained by the wood sale, refuses it whole first (finding 3), and the next village is a walk away
      expect(r.craftSale.firstTry.hammers).toBe(0);
      expect(r.craftSale.firstTry.coins).toBe(0);
      expect(r.craftSale.firstTry.toasts).toContain('toast.market_no_coins');
      expect(r.craftSale.village).not.toBe(r.village);
      // no free coins, no lost coins anywhere
      expect(r.diff).toEqual([]);
      expect(r.L1.coins).toBeCloseTo(r.L0.coins, 6);
      // the whole session, walks included, fits well inside the first hour
      expect(r.t).toBeLessThan(600);
      if (process.env.UPDATE_RECEIPT === '1') {
        mkdirSync('docs/econ', { recursive: true });
        const out = { mode, date: new Date().toISOString().slice(0, 10), seed: 42, world: 'v2 moontrail', ...r, L0: undefined, L1: undefined, coinsTotal: Math.round(r.L0.coins) };
        writeFileSync(`docs/econ/first-hour-receipt-${mode.toLowerCase()}.json`, JSON.stringify(out, null, 1) + '\n');
      }
    });
  }
});
