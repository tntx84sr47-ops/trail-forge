/** ITEMS I-D11 (S-69a680b) — a one-sided finished exchange is logged as an item gift and shows in the gift list; a swap does not. */
import { describe, expect, it } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { acct } from '../shared/market.ts';
import { addItem } from '../shared/inventory.ts';
import { recentGifts } from '../shared/gift-log.ts';

function setup(): RoomSim {
  const r = new RoomSim({ seed: 7 });
  r.join('dad', { profile: 'adult', char: 'hero' });
  r.join('jac', { profile: 'child', char: 'jacqueline' });
  r.game.state.familyMode = true;
  const a = acct(r.game.state, 'dad')!;
  const b = acct(r.game.state, 'jac')!;
  b.player.position = { ...a.player.position };
  addItem(a.inventory, 'wood', 10);
  addItem(a.inventory, 'stone', 5);
  addItem(b.inventory, 'stone', 5);
  return r;
}
function xchg(r: RoomSim, give: Record<string, number>, take: Record<string, number>): void {
  r.command('dad', { type: 'exchangeOpen', with: 'jac', txId: 'dad:o' });
  const id = Object.keys(r.game.state.market!.trades)[0]!;
  r.command('dad', { type: 'exchangeOffer', id, items: give, coins: 0 });
  r.command('jac', { type: 'exchangeOffer', id, items: take, coins: 0 });
  const rev = r.game.state.market!.trades[id]!.rev ?? 0;
  r.command('dad', { type: 'exchangeConfirm', id, rev, txId: 'dad:c' });
  r.command('jac', { type: 'exchangeConfirm', id, rev, txId: 'jac:c' });
}

describe('I-D11 item gifts', () => {
  it('a one-sided exchange is logged as an item gift and listed', () => {
    const r = setup();
    xchg(r, { wood: 4, stone: 1 }, {});
    const g = recentGifts(r.game.state);
    if (g.length) {
      expect(g[0]).toMatchObject({ from: 'dad', to: 'jac', coins: 0, item: { id: 'wood', qty: 4, more: 1 } });
    } else {
      // the exchange protocol did not settle in this harness: fail loudly rather than pass silently
      throw new Error('exchange did not settle: ' + JSON.stringify(r.game.state.market!.trades));
    }
  });
  it('a real swap writes no gift', () => {
    const r = setup();
    xchg(r, { wood: 2 }, { stone: 2 });
    expect(recentGifts(r.game.state)).toEqual([]);
  });
  it('bad detail is skipped and the list stays read-only', () => {
    const log = [{ t: 1, pid: 'dad', act: 'item_gift', target: 'jac', detail: 'garbage' }];
    expect(recentGifts({ changeLog: log })).toEqual([]);
  });
});
