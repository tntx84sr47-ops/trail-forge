/**
 * G143: packBuy binds a chosen destination; Deliver only succeeds there.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { packBestFundedDest, packBuy, packDeliver, packRoutes, PACK_UNITS } from '../shared/market.ts';

function fundWoodRoutes(s: ReturnType<typeof createGame>['state']) {
  const from = s.villages[0]!;
  from.stock.wood = 80;
  for (const v of s.villages) {
    if (v.id === from.id) continue;
    v.stock.coins = 50_000;
    v.stock.wood = 0;
  }
  s.coins = 500;
  s.labor.points = 50;
  s.player.position.x = from.center.x;
  s.player.position.z = from.center.z;
  return from;
}

describe('G143 packBuy binds destination', () => {
  it('stores the chosen `to` and refuses deliver at another village', () => {
    const g = createGame({ seed: 17 });
    const s = g.state;
    const from = fundWoodRoutes(s);
    const routes = packRoutes(s, from.id, 32).filter((r) => r.key === 'wood' && r.funded);
    expect(routes.length).toBeGreaterThanOrEqual(2);
    const chosen = routes[0]!;
    const other = routes.find((r) => r.to !== chosen.to)!;
    expect(other).toBeTruthy();
    const env = { events: [] as { type: string; key?: string }[] };
    expect(packBuy(s, env as never, { villageId: from.id, key: 'wood', to: chosen.to, txId: 'b1' })).toBe('ok');
    const pack = s.market!.packs[s.activeId]!;
    expect(pack.qty).toBe(PACK_UNITS);
    expect(pack.to).toBe(chosen.to);

    const wrong = s.villages.find((v) => v.id === other.to)!;
    s.player.position.x = wrong.center.x;
    s.player.position.z = wrong.center.z;
    expect(packDeliver(s, env as never, { txId: 'd-wrong' })).toBe('bad');
    expect(s.market!.packs[s.activeId]).toBeTruthy();
    expect(env.events.some((e) => e.key === 'toast.pack_wrong_dest')).toBe(true);

    const right = s.villages.find((v) => v.id === chosen.to)!;
    s.player.position.x = right.center.x;
    s.player.position.z = right.center.z;
    expect(packDeliver(s, env as never, { txId: 'd-ok' })).toBe('ok');
    expect(s.market!.packs[s.activeId]).toBeUndefined();
  });

  it('refuses Buy for an unfunded chosen destination even if another village can pay', () => {
    const g = createGame({ seed: 17 });
    const s = g.state;
    const from = fundWoodRoutes(s);
    const routes = packRoutes(s, from.id, 32).filter((r) => r.key === 'wood' && r.funded);
    expect(routes.length).toBeGreaterThanOrEqual(2);
    const richId = routes[0]!.to;
    const brokeId = routes[1]!.to;
    s.villages.find((v) => v.id === brokeId)!.stock.coins = 0;
    expect(packBestFundedDest(s, from.id, 'wood')).toBe(richId);
    const env = { events: [] as { type: string; key?: string }[] };
    expect(packBuy(s, env as never, { villageId: from.id, key: 'wood', to: brokeId, txId: 'u-broke' })).toBe('need');
    expect(s.market?.packs?.[s.activeId]).toBeUndefined();
    expect(env.events.some((e) => e.key === 'toast.pack_no_dest_coins')).toBe(true);
  });

  it('legacy packBuy without `to` stays unbound so any funded village can take delivery', () => {
    const g = createGame({ seed: 17 });
    const s = g.state;
    const from = fundWoodRoutes(s);
    expect(packBestFundedDest(s, from.id, 'wood')).toBeTruthy();
    const env = { events: [] as { type: string; key?: string }[] };
    expect(packBuy(s, env as never, { villageId: from.id, key: 'wood', txId: 'legacy' })).toBe('ok');
    expect(s.market!.packs[s.activeId]!.to).toBeUndefined();
  });
});
