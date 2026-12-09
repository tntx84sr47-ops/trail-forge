/**
 * LEAD G-8b courier ladder: XP only from real deliveries (pack + freight), distance-weighted, the same route again pays a quarter, ranks and titles,
 * the caravan perk, nothing minted, survives a market rebuild.
 */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { COURIER_EASE, COURIER_REPEAT_MUL, COURIER_REPEAT_SEC, COURIER_XP_MAX, courierDelivered, courierEase, courierInfo, courierRank, courierTitle, deliveryXp, routeMetres } from '../shared/courier.ts';
import { caravanInfo } from '../shared/caravan.ts';
import { villageMarket } from '../shared/market.ts';
import { PROF_RANK_XP } from '../shared/professions.ts';
import { ledger, ledgerDiff } from '../shared/invariants.ts';

function room() {
  const r = new RoomSim({ seed: 21 });
  r.join('dad', { profile: 'adult', char: 'hero' });
  const s = r.game.state;
  const [a, b, c] = s.villages;
  return { r, s, a: a!.id, b: b!.id, c: c?.id ?? b!.id };
}
const env = () => ({ events: [] as never[] });

describe('G-8b courier ladder', () => {
  it('xp scales with road distance and load, a cart adds, bounds hold', () => {
    expect(deliveryXp(0, 10, true)).toBe(0);
    expect(deliveryXp(80, 1, false)).toBe(1);
    expect(deliveryXp(800, 1, false)).toBeLessThan(deliveryXp(1600, 1, false));
    expect(deliveryXp(800, 40, false)).toBeGreaterThan(deliveryXp(800, 1, false));
    expect(deliveryXp(800, 10, true)).toBeGreaterThan(deliveryXp(800, 10, false));
    expect(deliveryXp(1e6, 999, true)).toBe(COURIER_XP_MAX);
  });
  it('a delivery pays once per trip, the same route again soon pays a quarter, later pays full', () => {
    const { s, a, b } = room();
    const m = routeMetres(s, a, b);
    expect(m).toBeGreaterThan(100);
    const full = courierDelivered(s, env(), 'dad', a, b, 10, false);
    expect(full).toBe(Math.max(1, Math.round(deliveryXp(m, 10, false))));
    const again = courierDelivered(s, env(), 'dad', b, a, 10, false); // the reverse is the same route
    expect(again).toBe(Math.max(1, Math.round(full * COURIER_REPEAT_MUL)));
    s.simTime += COURIER_REPEAT_SEC + 1;
    expect(courierDelivered(s, env(), 'dad', a, b, 10, false)).toBe(full);
    const i = courierInfo(s, 'dad');
    expect(i.deliveries).toBe(3);
    expect(i.metres).toBe(3 * m);
  });
  it('same village, an unknown village or no market pay nothing', () => {
    const { s, a } = room();
    expect(courierDelivered(s, env(), 'dad', a, a, 10, false)).toBe(0);
    expect(courierDelivered(s, env(), 'dad', a, 'nowhere', 10, false)).toBe(0);
    expect(courierInfo(s, 'dad').deliveries).toBe(0);
  });
  it('ranks follow the profession curve, a rank-up toasts with the title, the cap holds', () => {
    const { s, a, b } = room();
    const ev = env();
    let guard = 0;
    while (courierRank(s, 'dad') < 5 && guard++ < 200) {
      s.simTime += COURIER_REPEAT_SEC + 1;
      courierDelivered(s, ev, 'dad', a, b, 40, true);
    }
    expect(courierRank(s, 'dad')).toBe(5);
    expect(courierInfo(s, 'dad').xp).toBeLessThanOrEqual(PROF_RANK_XP[5]!);
    const ups = (ev.events as { key: string }[]).filter((e) => e.key.startsWith('toast.courier_up_')).map((e) => e.key);
    expect(ups).toEqual(['runner', 'messenger', 'courier', 'pathfinder', 'trailmaster', 'legend'].slice(1).map((t) => `toast.courier_up_${t}`));
    s.simTime += COURIER_REPEAT_SEC + 1;
    courierDelivered(s, env(), 'dad', a, b, 40, true);
    expect(courierInfo(s, 'dad').xp).toBe(PROF_RANK_XP[5]);
    expect(courierTitle(5)).toBe('legend');
    expect(courierTitle(99)).toBe('legend');
    expect(courierTitle(-1)).toBe('runner');
  });
  it('the caravan perk: a higher rank takes a share of the slowdown off; no cart, no change', () => {
    const { s, a, b } = room();
    const p = s.player.position;
    s.cart = { id: 'c', x: p.x + 1, y: p.y, z: p.z, yaw: 0, hitchedHorseId: 'h', cargo: { wood: 80 } };
    s.weather = 'storm';
    const base = caravanInfo(s).mul;
    let g = 0;
    while (courierRank(s, 'dad') < 3 && g++ < 100) {
      s.simTime += COURIER_REPEAT_SEC + 1;
      courierDelivered(s, env(), 'dad', a, b, 40, true);
    }
    const after = caravanInfo(s).mul;
    expect(after).toBeGreaterThan(base);
    expect(1 - after).toBeCloseTo((1 - base) * (1 - courierEase(3)), 6);
    expect(courierEase(5)).toBeCloseTo(5 * COURIER_EASE, 6);
    s.cart = undefined as never;
    expect(caravanInfo(s).mul).toBe(1);
  });
  it('nothing is minted and the record survives a market rebuild', () => {
    const { s, a, b } = room();
    const before = ledger(s);
    courierDelivered(s, env(), 'dad', a, b, 10, true);
    expect(ledgerDiff(before, ledger(s))).toEqual([]);
    const xp = courierInfo(s, 'dad').xp;
    villageMarket(s, a);
    expect(courierInfo(s, 'dad').xp).toBe(xp);
  });
});

describe('G-8b real deliveries by real commands', () => {
  const acc = (s: any, id: string) => (id === s.activeId ? s : s.slices[id]);
  it('a freight delivery by a hauler pays courier xp; the poster (not hauling) gets none; a delivery on the cart pays more', async () => {
    const { addItem } = await import('../shared/inventory.ts');
    const { ensureFr } = await import('../shared/freight.ts');
    const run = (cart: boolean) => {
      const r = new RoomSim({ seed: 5 });
      r.join('dad', { profile: 'adult', char: 'hero' });
      r.join('kid', { profile: 'child', char: 'hero' } as never);
      const s = r.game.state;
      s.familyMode = true;
      for (const id of ['dad', 'kid']) acc(s, id).coins = 1000;
      addItem(acc(s, 'dad').inventory, 'stone' as never, 60);
      const A = s.villages[0]!;
      const B = s.villages[1]!;
      r.place('dad', A.center.x, A.center.z);
      r.place('kid', A.center.x, A.center.z);
      r.command('dad', { type: 'frPost', from: A.id, dest: B.id, item: 'stone', qty: 60, pay: 30, col: 0, txId: `c1${cart}` } as never);
      const id = ensureFr(s).jobs[0]!.id;
      const p = acc(s, 'kid').player.position;
      if (cart) s.cart = { id: 'c', x: p.x + 1, y: p.y, z: p.z, yaw: 0, hitchedHorseId: null, cargo: {} };
      r.command('kid', { type: 'frAccept', id, ...(cart ? { cart: true } : {}), txId: `c2${cart}` } as never);
      r.place('kid', B.center.x, B.center.z);
      if (cart) s.cart = { id: 'c', x: B.center.x + 1, y: 0, z: B.center.z, yaw: 0, hitchedHorseId: null, cargo: { stone: 60 } };
      r.command('kid', { type: 'frDeliver', id, txId: `c3${cart}` } as never);
      expect(ensureFr(s).jobs.length).toBe(0);
      expect(courierInfo(s, 'dad').deliveries).toBe(0);
      return courierInfo(s, 'kid');
    };
    const bag = run(false);
    const onCart = run(true);
    expect(bag.deliveries).toBe(1);
    expect(bag.xp).toBeGreaterThan(0);
    expect(onCart.xp).toBeGreaterThanOrEqual(bag.xp);
  });
});

describe('G-8b trade pack delivery', () => {
  it('delivering a pack pays courier xp once; a refused delivery pays none', async () => {
    const { createGame } = await import('../shared/create-game.ts');
    const { packBuy, packDeliver, packRoutes } = await import('../shared/market.ts');
    const g = createGame({ seed: 17 });
    const s = g.state;
    const from = s.villages[0]!;
    from.stock.wood = 80;
    for (const v of s.villages) if (v.id !== from.id) { v.stock.coins = 50_000; v.stock.wood = 0; }
    s.coins = 500;
    s.labor.points = 50;
    s.player.position.x = from.center.x;
    s.player.position.z = from.center.z;
    const route = packRoutes(s, from.id, 32).find((r) => r.key === 'wood' && r.funded)!;
    const env = { events: [] as never[] };
    expect(packBuy(s, env as never, { villageId: from.id, key: 'wood', to: route.to, txId: 'p1' })).toBe('ok');
    expect(packDeliver(s, env as never, { txId: 'p-far' })).not.toBe('ok'); // still at the source: far / same village
    expect(courierInfo(s).deliveries).toBe(0);
    const to = s.villages.find((v) => v.id === route.to)!;
    s.player.position.x = to.center.x;
    s.player.position.z = to.center.z;
    expect(packDeliver(s, env as never, { txId: 'p-ok' })).toBe('ok');
    expect(courierInfo(s).deliveries).toBe(1);
    expect(courierInfo(s).xp).toBeGreaterThan(0);
    expect(packDeliver(s, env as never, { txId: 'p-ok' })).not.toBe('ok');
    expect(courierInfo(s).deliveries).toBe(1);
  });
});
