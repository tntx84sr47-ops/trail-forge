/**
 * ITEMS IQ3 stage 1: horse tack. A pack saddle raises the saddlebag to 12 stacks / 70 kg; a blanket slows hunger and
 * speeds stamina; tack goes on / off only next to your horse on foot, moves the item between bag and horse (nothing made
 * or lost), and is saved with the horse.
 */
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { createGame } from '../shared/create-game.ts';
import { ITEMS, RECIPES } from '../shared/data.ts';
import { WEIGHT_TABLE } from '../shared/weight.ts';
import { plainTotal } from '../shared/inventory.ts';
import { serializeState, applySaveBlob, deserializeSave } from '../shared/save.ts';
import { BLANKET, PACK_SADDLE, saddlebagCaps, tackOf } from '../shared/horse-tack.ts';

const en = JSON.parse(readFileSync('client/src/i18n/en.json', 'utf8')) as Record<string, string>;
const ru = JSON.parse(readFileSync('client/src/i18n/ru.json', 'utf8')) as Record<string, string>;
const TACK = ['pack_saddle', 'horse_blanket'];

function withHorse() {
  const g = createGame({ seed: 9, mapId: 'moontrail' } as never);
  g.tick(0.05);
  const s = g.state;
  const h = s.horses[0]!;
  h.tamed = true;
  h.x = s.player.position.x + 2;
  h.z = s.player.position.z;
  s.inventory.push({ id: 'pack_saddle', qty: 1 } as never, { id: 'horse_blanket', qty: 1 } as never);
  return { g, s, h };
}

describe('IQ3 stage 1: horse tack', () => {
  it('a pack saddle raises the saddlebag from 8 stacks / 40 kg to 12 / 70; it only comes off when the load fits again', () => {
    const { g, s, h } = withHorse();
    expect(saddlebagCaps(h)).toEqual({ slots: 8, kg: 40 });
    s.inventory.push({ id: 'stone', qty: 50 } as never);
    const kg = WEIGHT_TABLE.stone! * 50; // 50 kg: over the plain 40, inside the pack saddle's 70
    expect(kg).toBeGreaterThan(40);
    expect(kg).toBeLessThanOrEqual(70);
    expect(g.command({ type: 'horseBagPut', item: 'stone', qty: 50 } as never)).toBe(false);
    expect(g.command({ type: 'horseTackOn', item: 'pack_saddle' } as never)).toBe(true);
    expect(plainTotal(s.inventory, 'pack_saddle')).toBe(0);
    expect(tackOf(h).pack).toBe('pack_saddle');
    expect(saddlebagCaps(h)).toEqual({ ...PACK_SADDLE });
    expect(g.command({ type: 'horseBagPut', item: 'stone', qty: 50 } as never)).toBe(true);
    // overloaded for the plain limits: refuses to come off, nothing moves
    expect(g.command({ type: 'horseTackOff', slot: 'pack' } as never)).toBe(false);
    expect(tackOf(h).pack).toBe('pack_saddle');
    expect(g.command({ type: 'horseBagTake', item: 'stone', qty: 50 } as never)).toBe(true);
    expect(g.command({ type: 'horseTackOff', slot: 'pack' } as never)).toBe(true);
    expect(plainTotal(s.inventory, 'pack_saddle')).toBe(1);
    expect(tackOf(h).pack).toBeUndefined();
  });

  it('only next to your own horse, on foot; one per slot', () => {
    const { g, s, h } = withHorse();
    h.x += 30;
    expect(g.command({ type: 'horseTackOn', item: 'horse_blanket' } as never)).toBe(false);
    expect(plainTotal(s.inventory, 'horse_blanket')).toBe(1);
    h.x -= 30;
    expect(g.command({ type: 'horseTackOn', item: 'horse_blanket' } as never)).toBe(true);
    s.inventory.push({ id: 'horse_blanket', qty: 1 } as never);
    expect(g.command({ type: 'horseTackOn', item: 'horse_blanket' } as never)).toBe(false);
    expect(plainTotal(s.inventory, 'horse_blanket')).toBe(1);
    expect(g.command({ type: 'horseTackOn', item: 'wood' } as never)).not.toBe(true);
  });

  it('a blanket: the horse loses hunger slower and regains stamina faster (same game, with vs without)', () => {
    const run = (blanket: boolean) => {
      const { g, s, h } = withHorse();
      if (blanket) expect(g.command({ type: 'horseTackOn', item: 'horse_blanket' } as never)).toBe(true);
      h.hunger = 90;
      h.stamina = 20;
      for (let i = 0; i < 200; i++) g.tick(0.05); // 10 s idle
      void s;
      return { hunger: 90 - h.hunger!, stamina: h.stamina! - 20 };
    };
    const a = run(false);
    const b = run(true);
    expect(a.hunger).toBeGreaterThan(0);
    expect(b.hunger).toBeLessThan(a.hunger);
    expect(b.hunger).toBeCloseTo(a.hunger * (1 - BLANKET.hungerSave), 1);
    expect(b.stamina).toBeGreaterThan(a.stamina);
  });

  it('tack is saved with the horse and comes back on load (unknown items / wrong slots are dropped)', () => {
    const { g, s } = withHorse();
    expect(g.command({ type: 'horseTackOn', item: 'pack_saddle' } as never)).toBe(true);
    const blob = deserializeSave(serializeState(s)) as any; // eslint-disable-line @typescript-eslint/no-explicit-any
    blob.state.horses[0].tack.blanket = 'pack_saddle'; // wrong slot: dropped
    const g2 = createGame({ seed: 9, mapId: 'moontrail' } as never);
    applySaveBlob(g2.state, blob);
    expect(tackOf(g2.state.horses[0]).pack).toBe('pack_saddle');
    expect(tackOf(g2.state.horses[0]).blanket).toBeUndefined();
  });

  it('catalog: recipe from I1 materials, weight, RU/EN, icon, no craft-and-sell loop', async () => {
    const { baseValueOf } = await import('../shared/economy.ts');
    for (const id of TACK) {
      expect(id in ITEMS).toBe(true);
      const r = RECIPES.find((x) => x.output === id)!;
      expect(r.meta!.station).toBe('workbench');
      expect(Object.keys(r.cost).some((k) => ['strap', 'canvas', 'thread', 'rivet'].includes(k))).toBe(true);
      expect(WEIGHT_TABLE[id]).toBeGreaterThan(0);
      for (const d of [en, ru]) for (const k of [`item.${id}`, `craft.desc.${id}`]) expect(d[k], k).toBeTruthy();
      expect(existsSync(`client/public/icons/${id}.svg`)).toBe(true);
      const input = Object.entries(r.cost).reduce((a, [k, n]) => a + baseValueOf(k) * (n ?? 0), 0);
      expect(baseValueOf(id)).toBeGreaterThanOrEqual(input * 0.9);
      expect(baseValueOf(id)).toBeLessThanOrEqual(input * 1.25);
    }
  });
});
