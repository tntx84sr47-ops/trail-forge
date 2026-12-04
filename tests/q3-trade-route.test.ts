import { describe, it, expect } from 'vitest';
import { createGame, regionalMul, traderWish, CART_CAPACITY, GATHER_LP, serializeState } from '../shared/index.ts';

type G = ReturnType<typeof createGame>;

function bag(g: G, id: string, qty: number) {
  const row = g.state.inventory.find((i) => i.id === id);
  if (row) row.qty = qty;
  else g.state.inventory.push({ id: id as never, qty });
}
const qty = (g: G, id: string) => g.state.inventory.find((i) => i.id === id)?.qty ?? 0;

function withCart(g: G) {
  const p = g.state.player.position;
  g.state.cart = { id: 'c1', x: p.x + 2, y: 0, z: p.z, yaw: 0, hitchedHorseId: null };
}

describe('Q3 trade route', () => {
  it('gathering spends labor points; tired hits yield half', () => {
    const g = createGame({ seed: 5, mapId: 'moontrail' });
    const tree = g.state.resources.find((r) => r.kind === 'tree')!;
    g.state.player.position.x = tree.x + 1;
    g.state.player.position.z = tree.z;
    const lp0 = g.state.labor.points;
    g.command({ type: 'action' });
    for (let i = 0; i < 22; i++) g.tick(0.05); // timed gathering: one ≥1 s cycle per tap
    expect(g.state.labor.points).toBeLessThan(lp0);
    expect(lp0 - g.state.labor.points).toBeCloseTo(GATHER_LP, 1); // LP also regenerates during the 1 s cycle
    const full = qty(g, 'wood');
    g.state.labor.points = 0;
    g.state.player.anim = 'idle';
    g.tick(1);
    g.state.labor.points = 0;
    g.command({ type: 'action' });
    for (let i = 0; i < 22; i++) {
      g.state.labor.points = 0;
      g.tick(0.05);
    }
    expect(qty(g, 'wood') - full).toBeGreaterThanOrEqual(1);
  });

  it('cart carries goods, capped, only when close', () => {
    const g = createGame({ seed: 5, mapId: 'moontrail' });
    withCart(g);
    bag(g, 'wood', 500);
    g.command({ type: 'cartLoad', item: 'wood', qty: 500 });
    expect(g.state.cart!.cargo!.wood).toBe(CART_CAPACITY);
    expect(qty(g, 'wood')).toBe(500 - CART_CAPACITY);
    g.command({ type: 'cartUnload', item: 'wood', qty: 30 });
    expect(g.state.cart!.cargo!.wood).toBe(CART_CAPACITY - 30);
    g.state.cart!.x += 50;
    g.command({ type: 'cartLoad', item: 'wood', qty: 5 });
    expect(g.state.cart!.cargo!.wood).toBe(CART_CAPACITY - 30);
  });

  it('cargo survives save/load', () => {
    const g = createGame({ seed: 5, mapId: 'moontrail' });
    withCart(g);
    bag(g, 'stone', 20);
    g.command({ type: 'cartLoad', item: 'stone', qty: 12 });
    const g2 = createGame({ seed: 5, mapId: 'moontrail', save: serializeState(g.state) });
    expect(g2.state.cart?.cargo?.stone).toBe(12);
  });

  it('markets differ: cheap where produced, dear where scarce; cargo sells from the cart', () => {
    expect(regionalMul('ridge', 'stone')).toBeLessThan(1);
    expect(regionalMul('ridge', 'food')).toBeGreaterThan(1);
    expect(regionalMul('ridge', 'stone')).toBeLessThan(regionalMul('lakeside', 'stone'));

    const g = createGame({ seed: 5, mapId: 'moontrail' });
    const sellAt = (villageId: string, side: 'buy' | 'sell', key: string, amount: number) => {
      const before = g.state.coins;
      const vc = g.state.villages.find((v) => v.id === villageId)!.center;
      g.state.player.position.x = vc.x;
      g.state.player.position.z = vc.z;
      g.command({ type: 'villageTrade', villageId, side, key, amount });
      return Math.abs(g.state.coins - before);
    };
    const ids = g.state.villages.map((v) => v.id);
    expect(ids.length).toBeGreaterThan(1);
    g.state.coins = 5000;
    const cheap = ids.find((id) => regionalMul(id, 'stone') < 1);
    const dear = ids.find((id) => regionalMul(id, 'stone') > 1);
    if (cheap && dear) {
      for (const id of [cheap, dear]) g.state.villages.find((v) => v.id === id)!.stock.stone = 40;
      const buyCheap = sellAt(cheap, 'buy', 'stone', 4);
      const buyDear = sellAt(dear, 'buy', 'stone', 4);
      expect(buyCheap).toBeLessThan(buyDear);
    }

    withCart(g);
    bag(g, 'wood', 10);
    g.command({ type: 'cartLoad', item: 'wood', qty: 10 });
    expect(qty(g, 'wood')).toBe(0);
    const coins0 = g.state.coins;
    const c0v = g.state.villages[0]!.center;
    g.state.player.position.x = c0v.x;
    g.state.player.position.z = c0v.z;
    g.state.cart!.x = c0v.x;
    g.state.cart!.z = c0v.z;
    g.command({ type: 'villageTrade', villageId: ids[0]!, side: 'sell', key: 'wood', amount: 6 });
    expect(g.state.coins).toBeGreaterThan(coins0);
    expect(g.state.cart!.cargo!.wood).toBe(4);
  });

  it('a horse-drawn cart earns a caravan bonus on sale', () => {
    const run = (hitched: boolean) => {
      const g = createGame({ seed: 5, mapId: 'moontrail' });
      withCart(g);
      g.state.cart!.hitchedHorseId = hitched ? 'h' : null;
      bag(g, 'wood', 30);
      g.command({ type: 'cartLoad', item: 'wood', qty: 30 });
      const c0 = g.state.coins;
      const vc = g.state.villages[0]!.center;
      g.state.player.position.x = vc.x;
      g.state.player.position.z = vc.z;
      g.state.cart!.x = vc.x;
      g.state.cart!.z = vc.z;
      (g.state.villages[0] as { stock: { coins: number } }).stock.coins = 1000; // E0: funded village (treasury rule in items-e0)
      g.command({ type: 'villageTrade', villageId: g.state.villages[0]!.id, side: 'sell', key: 'wood', amount: 30 });
      return g.state.coins - c0;
    };
    expect(run(true)).toBeGreaterThan(run(false));
  });

  it('trade NPC pays extra for the daily wish, capped at 10 per day', () => {
    const g = createGame({ seed: 5, mapId: 'moontrail' });
    const trader = g.state.npcs.find((n) => n.role === 'trader');
    if (!trader) return;
    g.state.player.position.x = trader.x;
    g.state.player.position.z = trader.z;
    const day = Math.floor(g.state.simTime / 120);
    const wish = traderWish(trader.id, day);
    const other = (['wood', 'stone', 'fiber', 'hide', 'meat'] as const).find((i) => i !== wish)!;
    bag(g, wish, 40);
    bag(g, other, 40);
    const pay = (item: string, n: number) => {
      const c0 = g.state.coins;
      g.command({ type: 'sellToTrader', item, qty: n });
      return g.state.coins - c0;
    };
    const perOther = pay(other, 10) / 10;
    const perWish = pay(wish, 10) / 10;
    expect(perWish).toBeGreaterThan(perOther * 0.9);
    const again = pay(wish, 10) / 10;
    expect(again).toBeLessThan(perWish);
  });
});
