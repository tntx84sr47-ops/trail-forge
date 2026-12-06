import { describe, it, expect } from 'vitest';
import { createGame, addItem, itemQty, AA_HORSE, ensureHorseAa, horseBagPut, horseBagTake, aaRideMul } from '../shared/index.ts';

describe('G157 horse bag + living mount', () => {
  it('saddlebag put/take respects weight and slows the mount when heavy', () => {
    const g = createGame({ seed: 7 });
    const h = g.state.horses.find((x) => x.tamed) ?? g.state.horses[0];
    expect(h).toBeTruthy();
    h.tamed = true;
    ensureHorseAa(h!);
    expect(h!.hp).toBe(AA_HORSE.maxHp);
    expect(h!.bag).toEqual([]);

    addItem(g.state.inventory, 'wood', 8);
    const put = horseBagPut(g.state, 'wood', 5);
    expect(put.ok).toBe(true);
    expect(itemQty(h!.bag!, 'wood')).toBe(5);
    expect((h!.bagWeight ?? 0) > 0).toBe(true);

    g.state.player.mounted = true;
    h!.mounted = true;
    const light = aaRideMul(g.state);

    // Fill toward the 40 kg cap (fiber is light per unit)
    addItem(g.state.inventory, 'fiber', 50);
    const put2 = horseBagPut(g.state, 'fiber', 40);
    expect(put2.ok).toBe(true);
    const heavy = aaRideMul(g.state);
    expect(heavy).toBeLessThan(light);

    const take = horseBagTake(g.state, 'wood', 5);
    expect(take.ok).toBe(true);
    expect(itemQty(g.state.inventory, 'wood')).toBeGreaterThanOrEqual(5);
  });

  it('refuses overweight puts', () => {
    const g = createGame({ seed: 8 });
    const h = g.state.horses[0]!;
    h.tamed = true;
    ensureHorseAa(h);
    addItem(g.state.inventory, 'ingot', 80);
    const r = horseBagPut(g.state, 'ingot', 80);
    expect(r.ok).toBe(false);
    expect(r.reason).toBe('heavy');
  });

  it('refuses invalid ids and non-finite transfer amounts without corrupting inventories', () => {
    const g = createGame({ seed: 9 });
    const h = g.state.horses[0]!;
    h.tamed = true;
    ensureHorseAa(h);
    addItem(g.state.inventory, 'wood', 4);
    expect(horseBagPut(g.state, '__proto__', 1).reason).toBe('bad_item');
    expect(horseBagPut(g.state, 'wood', Number.NaN).ok).toBe(false);
    expect(horseBagPut(g.state, 'wood', Infinity).ok).toBe(false);
    expect(itemQty(g.state.inventory, 'wood')).toBe(4);
    expect(horseBagPut(g.state, 'wood', 2).ok).toBe(true);
    expect(horseBagTake(g.state, 'wood', Number.NaN).ok).toBe(false);
    expect(horseBagTake(g.state, 'wood', Infinity).ok).toBe(false);
    expect(itemQty(h.bag!, 'wood')).toBe(2);
    expect(itemQty(g.state.inventory, 'wood')).toBe(2);
  });

});
