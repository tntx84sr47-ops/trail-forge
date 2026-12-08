import { describe, expect, it } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { ledger } from '../shared/invariants.ts';
import { acct } from '../shared/market.ts';
import { purseKind } from '../shared/coin-gift.ts';

function room(family = true): RoomSim {
  const r = new RoomSim({ seed: 7 });
  r.join('dad', { profile: 'adult', char: 'hero' });
  r.join('jac', { profile: 'child', char: 'jacqueline' });
  r.game.state.familyMode = family;
  acct(r.game.state, 'dad')!.coins = 100;
  acct(r.game.state, 'jac')!.coins = 20;
  return r;
}
const coins = (r: RoomSim, id: string): number => acct(r.game.state, id)!.coins;

describe('LEAD S-e8a914e coin gift between family members', () => {
  it('pocket money to the child and back, total conserved', () => {
    const r = room();
    const before = ledger(r.game.state).coins;
    r.command('dad', { type: 'coinGift', to: 'jac', coins: 15, txId: 'dad:g1' });
    expect([coins(r, 'dad'), coins(r, 'jac')]).toEqual([85, 35]);
    r.command('jac', { type: 'coinGift', to: 'dad', coins: 5, txId: 'jac:g1' });
    expect([coins(r, 'dad'), coins(r, 'jac')]).toEqual([90, 30]);
    expect(ledger(r.game.state).coins).toBe(before);
    expect(r.game.state.changeLog?.filter((x) => x.act === 'coin_gift').length).toBe(2);
  });
  it('a retry with the same txId pays once', () => {
    const r = room();
    for (let i = 0; i < 3; i++) r.command('dad', { type: 'coinGift', to: 'jac', coins: 10, txId: 'dad:same' });
    expect(coins(r, 'jac')).toBe(30);
  });
  it('refuses more than you have, zero, fractions, yourself and strangers', () => {
    const r = room();
    for (const c of [{ to: 'jac', coins: 21, by: 'jac', who: 'dad' }, { to: 'jac', coins: 0 }, { to: 'jac', coins: 2.5 }, { to: 'dad', coins: 1 }, { to: 'nobody', coins: 1 }]) {
      r.command((c as { by?: string }).by ?? 'dad', { type: 'coinGift', to: c.to, coins: c.coins });
    }
    expect([coins(r, 'dad'), coins(r, 'jac')]).toEqual([100, 20]);
  });
  it('a child cannot give away her savings outside a family world; a grown-up can', () => {
    const r = room(false);
    r.command('jac', { type: 'coinGift', to: 'dad', coins: 5 });
    expect(coins(r, 'jac')).toBe(20);
    r.command('dad', { type: 'coinGift', to: 'jac', coins: 5 });
    expect(coins(r, 'jac')).toBe(25);
  });
  it('the child keeps a piggy bank, a grown-up a wallet', () => {
    const r = room();
    expect(purseKind(r.game.state, 'jac')).toBe('piggy');
    expect(purseKind(r.game.state, 'dad')).toBe('wallet');
  });
});
