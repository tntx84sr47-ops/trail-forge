/** ITEMS I-D9 (S-124bfe4) — last coin gifts from the change log: newest first, max 5, only coin_gift, read-only. */
import { describe, expect, it } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { acct } from '../shared/market.ts';
import { recentGifts } from '../shared/gift-log.ts';

describe('I-D9 last gifts', () => {
  it('lists real gifts newest first, at most 5, ignoring other log acts', () => {
    const r = new RoomSim({ seed: 7 });
    r.join('dad', { profile: 'adult', char: 'hero' });
    r.join('jac', { profile: 'child', char: 'jacqueline' });
    r.game.state.familyMode = true;
    acct(r.game.state, 'dad')!.coins = 100;
    for (let i = 1; i <= 7; i++) r.command('dad', { type: 'coinGift', to: 'jac', coins: i, txId: `dad:${i}` });
    r.game.state.changeLog!.push({ t: 1, pid: 'dad', act: 'build', target: 'x' }, { t: 2, pid: 'dad', act: 'coin_gift', target: 'jac', detail: 'oops' });
    const h = r.stateHash();
    const g = recentGifts(r.game.state);
    expect(g.map((x) => x.coins)).toEqual([7, 6, 5, 4, 3]);
    expect(g[0]).toMatchObject({ from: 'dad', to: 'jac' });
    expect(recentGifts({ changeLog: undefined })).toEqual([]);
    expect(r.stateHash()).toBe(h);
  });
});
