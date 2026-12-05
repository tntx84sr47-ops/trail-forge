import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { ensureMarket, packBuy, packCancel, packDeliver, PACK_UNITS } from '../shared/market.ts';

function haulGame() {
  const g = createGame({ seed: 42, mapId: 'moontrail' });
  const s = g.state;
  s.familyMode = true;
  s.coins = 500;
  s.labor.points = 50;
  const from = s.villages[0]!;
  const to = s.villages[1]!;
  from.stock.fiber = 40;
  from.stock.coins = 0;
  to.stock.coins = 5; // too poor to pay a delivery
  to.stock.fiber = 0;
  // G141: packBuy needs some other village funded (not the broke dest we walk to)
  for (const v of s.villages) if (v.id !== from.id && v.id !== to.id) v.stock.coins = 50_000;
  s.player.position.x = from.center.x;
  s.player.position.z = from.center.z;
  s.selectedVillageId = from.id;
  return { g, s, from, to };
}

describe('G138 packCancel', () => {
  it('returns goods to the source and refunds what the source still holds', () => {
    const { g, s, from } = haulGame();
    const env = { events: [] as { type: string; key?: string }[] };
    expect(packBuy(s, env as never, { villageId: from.id, key: 'fiber', txId: 't1' })).toBe('ok');
    const paid = ensureMarket(s).packs[s.activeId]!.paid;
    expect(from.stock.fiber).toBe(40 - PACK_UNITS);
    // village kept the purchase coins
    expect(from.stock.coins).toBe(paid);
    const coinsBefore = s.coins;
    expect(packCancel(s, env as never, { txId: 't2' })).toBe('ok');
    expect(ensureMarket(s).packs[s.activeId]).toBeUndefined();
    expect(from.stock.fiber).toBe(40);
    expect(s.coins).toBe(coinsBefore + paid);
    expect(from.stock.coins).toBe(0);
    expect(env.events.some((e) => e.key === 'toast.pack_cancelled')).toBe(true);
  });

  it('unblocks a player stuck at a broke destination', () => {
    const { g, s, from, to } = haulGame();
    const env = { events: [] as { type: string; key?: string }[] };
    // G143: unbound Buy (no `to`) — walk to a broke village and Cancel
    packBuy(s, env as never, { villageId: from.id, key: 'fiber', txId: 'a' });
    s.player.position.x = to.center.x;
    s.player.position.z = to.center.z;
    expect(packDeliver(s, env as never, { txId: 'b' })).toBe('need');
    expect(ensureMarket(s).packs[s.activeId]).toBeTruthy();
    expect(packCancel(s, env as never, { txId: 'c' })).toBe('ok');
    expect(ensureMarket(s).packs[s.activeId]).toBeUndefined();
    // command() always returns true when the case runs; packCancel itself is a no-op when empty
    g.command({ type: 'packCancel', txId: 'd' });
    expect(ensureMarket(s).packs[s.activeId]).toBeUndefined();
    expect(packCancel(s, env as never, { txId: 'e' })).toBe('bad');
  });
});
