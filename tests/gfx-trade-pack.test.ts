import { describe, expect, it } from 'vitest';
import { PACK_CRATE, PACK_LOOK, packKey, packLayout } from '../client/src/actors/trade-pack-model.ts';
import { lookOf } from '../client/src/world/store-goods-model.ts';
import { TRADE_KEYS } from '../shared/market.ts';

describe('GFX-10 the trade pack shows (model)', () => {
  it('every trade key has a look for the goods on top', () => {
    for (const k of TRADE_KEYS) expect(lookOf(PACK_LOOK[k]!), k).not.toBeNull();
  });

  it('a crate with frame and straps, the goods of the key on top', () => {
    const p = packLayout('wood', true);
    const crate = p[0]!;
    expect(crate.shape).toBe('block');
    expect(crate.sv![0] * 0.22).toBeCloseTo(PACK_CRATE.w, 5);
    expect(p.filter((x) => x.shape === 'log')).toHaveLength(2);
    const top = PACK_CRATE.y + PACK_CRATE.h / 2;
    for (const x of p.filter((q) => q.shape === 'log')) expect(x.y).toBeGreaterThan(top);
    expect(packLayout('food', true).filter((x) => x.shape === 'sack')).toHaveLength(3);
    expect(packLayout('nonsense', true)).toHaveLength(7); // crate parts only
  });

  it('rides behind the backpack when one is worn, on the back without; straps reach the shoulders', () => {
    const withBag = packLayout('stone', true)[0]!.z;
    const noBag = packLayout('stone', false)[0]!.z;
    expect(withBag).toBeLessThan(noBag);
    for (const s of packLayout('stone', true).slice(5, 7)) expect(s.z).toBeGreaterThan(-0.25);
    expect(packKey('wood', true)).not.toBe(packKey('wood', false));
    expect(packKey('wood', true)).not.toBe(packKey('stone', true));
  });
});
