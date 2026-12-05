/**
 * G141: cannot buy a pack when no destination village can pay (owner: villages without coins).
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { packBuy, packHasFundedDest, packRoutes, PACK_UNITS } from '../shared/market.ts';

describe('G141 pack buy needs a funded destination', () => {
  it('refuses packBuy when every other village is broke', () => {
    const g = createGame({ seed: 17 });
    const s = g.state;
    s.coins = 500;
    s.labor.points = 50;
    const from = s.villages[0]!;
    from.stock.wood = 80;
    for (const v of s.villages) if (v.id !== from.id) v.stock.coins = 0;
    s.player.position.x = from.center.x;
    s.player.position.z = from.center.z;
    expect(packHasFundedDest(s, from.id, 'wood')).toBe(false);
    expect(packRoutes(s, from.id, 20).filter((r) => r.key === 'wood').every((r) => !r.funded)).toBe(true);
    const env = { events: [] as { type: string; key?: string }[] };
    const wood0 = from.stock.wood;
    const coins0 = s.coins;
    expect(packBuy(s, env as never, { villageId: from.id, key: 'wood', txId: 'u1' })).toBe('need');
    expect(from.stock.wood).toBe(wood0);
    expect(s.coins).toBe(coins0);
    expect(s.market?.packs?.[s.activeId]).toBeUndefined();
    expect(env.events.some((e) => e.key === 'toast.pack_no_dest_coins')).toBe(true);
  });

  it('allows packBuy once a destination is funded', () => {
    const g = createGame({ seed: 17 });
    const s = g.state;
    s.coins = 500;
    s.labor.points = 50;
    const from = s.villages[0]!;
    const to = s.villages[1]!;
    from.stock.wood = 80;
    for (const v of s.villages) if (v.id !== from.id) v.stock.coins = 0;
    to.stock.coins = 50_000;
    s.player.position.x = from.center.x;
    s.player.position.z = from.center.z;
    expect(packHasFundedDest(s, from.id, 'wood')).toBe(true);
    const env = { events: [] as { type: string; key?: string }[] };
    expect(packBuy(s, env as never, { villageId: from.id, key: 'wood', txId: 'u2' })).toBe('ok');
    expect(s.market?.packs?.[s.activeId]?.qty).toBe(PACK_UNITS);
  });
});
