import { describe, it, expect } from 'vitest';
import {
  isBarterPlain,
  barterRefuseToast,
  barterOverpay,
  barterGiveQty,
  barterFooterLabel,
  tradeBodyHtml,
} from '../client/src/ui/panels/barter-ui.ts';
import { RoomSim } from '../server/world/room-sim.ts';

describe('G47 barter-ui', () => {
  it('treats uid/graded/dur rows as non-transferable', () => {
    expect(isBarterPlain({ id: 'wood', qty: 2 } as never)).toBe(true);
    expect(isBarterPlain({ uid: 'u1' })).toBe(false);
    expect(isBarterPlain({ g: 1 })).toBe(false);
    expect(isBarterPlain({ dur: 50 })).toBe(false);
  });

  it('maps refuse reasons to distinct toast keys', () => {
    expect(barterRefuseToast('unfair')).toBe('toast.barter_unfair');
    expect(barterRefuseToast('empty')).toBe('toast.barter_empty');
    expect(barterRefuseToast('reserve')).toBe('toast.barter_reserve');
    expect(barterRefuseToast('stock')).toBe('toast.barter_stock');
    expect(barterRefuseToast('need')).toBe('toast.need');
    expect(barterRefuseToast(undefined)).toBe('toast.need');
  });

  it('flags overpay when give ≫ take', () => {
    expect(barterOverpay(10, 8)).toBe(false);
    expect(barterOverpay(10, 7)).toBe(true);
    expect(barterOverpay(0, 5)).toBe(false);
  });

  it('hides uid rows from the give list and renders why/overpay markers', () => {
    const r = new RoomSim({ seed: 11 });
    r.join('dad', { profile: 'adult', char: 'hero' });
    const st = r.game.state;
    const v = st.villages[0]!;
    const inv = [
      { id: 'wood', qty: 20 },
      { id: 'axe', qty: 1, uid: 'axe-unique', g: 1 as const, dur: 80 },
    ];
    const rows = barterGiveQty(inv as never);
    expect(rows.map((x) => x.id)).toEqual(['wood']);
    expect(rows.find((x) => x.id === 'axe')).toBeUndefined();

    const html = tradeBodyHtml({
      village: v,
      inventory: inv as never,
      offer: { give: { wood: 5 }, take: { stone: 40 } },
      relation: 0,
      ico: (x) => x,
      itemIcon: () => '?',
      t: (k) => k,
    });
    expect(html).toContain('data-barter="1"');
    expect(html).toContain('data-barter-row="give:wood"');
    expect(html).not.toContain('data-barter-row="give:axe"');
    expect(html).toMatch(/data-barter-why="unfair"|data-barter-why="reserve"|data-barter-why="need"/);
    expect(html).toContain('data-barter-footer="1"');
  });

  it('footer says give/ask whole values (WORLD G47 ask)', () => {
    expect(barterFooterLabel((k) => (k === 'dialog.give_ask' ? 'you give {g} · ask {a}' : k), 51.2, 2.7)).toBe(
      'you give 51 · ask 3',
    );
    expect(barterFooterLabel((k) => (k === 'dialog.give_ask' ? 'вы даёте {g} · просите {a}' : k), 51.2, 2.7)).toBe(
      'вы даёте 51 · просите 3',
    );
  });
});
