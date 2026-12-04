import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import { countItem, itemQty } from '../shared/inventory.ts';

type G = ReturnType<typeof createGame>;
const fresh = () => createGame({ seed: 9, mapId: 'moontrail' } as never) as G;

describe('equipment and item use', () => {
  it('wearing a hide vest moves it to the chest slot and gives armor; taking it off returns it', () => {
    const g = fresh();
    const s = g.state as any;
    s.inventory.push({ id: 'hide_vest', qty: 1 });
    g.command({ type: 'equip', itemId: 'hide_vest' } as never);
    expect(s.equipment.chest).toBe('hide_vest');
    expect(countItem(s.inventory, 'hide_vest')).toBe(0); // T-18: gear is a unique instance row
    g.command({ type: 'unequip', slot: 'chest' } as never);
    expect(s.equipment.chest).toBeUndefined();
    expect(countItem(s.inventory, 'hide_vest')).toBe(1);
  });

  it('eating meat raises hunger and uses one piece', () => {
    const g = fresh();
    const s = g.state as any;
    s.vitals.hunger = 40;
    s.inventory.push({ id: 'meat', qty: 2 });
    const m0 = itemQty(s.inventory, 'meat');
    g.command({ type: 'useItem', itemId: 'meat' } as never);
    expect(s.vitals.hunger).toBe(55);
    expect(itemQty(s.inventory, 'meat')).toBe(m0 - 1);
  });

  it('crafting never eats resources when something is missing', () => {
    const g = fresh();
    const s = g.state as any;
    s.inventory = [{ id: 'hide', qty: 3 }]; // hide vest needs hide 3 + fiber 2
    g.command({ type: 'craft', recipeId: 'craft_hide_vest' } as never);
    expect(itemQty(s.inventory, 'hide')).toBe(3);
    s.inventory.push({ id: 'fiber', qty: 2 });
    g.command({ type: 'craft', recipeId: 'craft_hide_vest' } as never);
    expect(countItem(s.inventory, 'hide_vest')).toBe(1);
  });
});

describe('crocodiles attack (owner rule: small but real damage)', () => {
  function nearCroc(familyMode: boolean) {
    const g = fresh();
    const s = g.state as any;
    s.familyMode = familyMode;
    s.player.position.x = s.camp.x + 60; // outside the camp safe zone
    s.player.position.z = s.camp.z + 60;
    s.player.position.y = g.heightAt(s.player.position.x, s.player.position.z) + 1;
    s.animals.push({ id: 'test_croc', kind: 'crocodile', x: s.player.position.x + 3, y: s.player.position.y, z: s.player.position.z, yaw: 0, anim: 'idle', fear: 0 });
    return g;
  }
  it('a crocodile closes in and bites; armor reduces the bite', () => {
    const a = nearCroc(false);
    const hp0 = (a.state as any).vitals.hp;
    for (let i = 0; i < 40; i++) a.tick(0.05);
    const lostBare = hp0 - (a.state as any).vitals.hp;
    expect(lostBare).toBeGreaterThan(3);
    expect(lostBare).toBeLessThan(20);

    const b = nearCroc(false);
    const sb = b.state as any;
    sb.equipment = { chest: 'hide_vest', legs: 'hide_pants' };
    for (let i = 0; i < 40; i++) b.tick(0.05);
    expect(hp0 - sb.vitals.hp).toBeLessThan(lostBare);
  });
  it('Family: bites hurt a little but never below the safe floor', () => {
    const g = nearCroc(true);
    const s = g.state as any;
    s.vitals.hp = 22;
    for (let i = 0; i < 400; i++) {
      const c = s.animals.find((x: any) => x.id === 'test_croc');
      c.retreatT = 0;
      g.tick(0.05);
    }
    expect(s.vitals.hp).toBeGreaterThanOrEqual(20);
    expect(g.drainEvents().some((e: any) => e.type === 'toast' && e.key === 'toast.bitten')).toBe(true);
  });
});
