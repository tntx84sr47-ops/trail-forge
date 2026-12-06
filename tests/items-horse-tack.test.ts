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
import { serializeState, applySaveBlob, deserializeSave } from '../shared/save.ts';
import { BLANKET, PACK_SADDLE, saddlebagCaps, tackMax, tackOf } from '../shared/horse-tack.ts';
import { allRows, itemsTick } from '../shared/repair.ts';

const en = JSON.parse(readFileSync('client/src/i18n/en.json', 'utf8')) as Record<string, string>;
const ru = JSON.parse(readFileSync('client/src/i18n/ru.json', 'utf8')) as Record<string, string>;
const TACK = ['pack_saddle', 'horse_blanket'];
/** All rows of an id (plain and graded instances). */
const count = (inv: { id: string; qty: number }[], id: string) => inv.filter((r) => r.id === id).reduce((a, r) => a + r.qty, 0);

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
    expect(count(s.inventory, 'pack_saddle')).toBe(0);
    expect(tackOf(h).pack?.id).toBe('pack_saddle');
    expect(saddlebagCaps(h)).toEqual({ ...PACK_SADDLE });
    expect(g.command({ type: 'horseBagPut', item: 'stone', qty: 50 } as never)).toBe(true);
    // overloaded for the plain limits: refuses to come off, nothing moves
    expect(g.command({ type: 'horseTackOff', slot: 'pack' } as never)).toBe(false);
    expect(tackOf(h).pack?.id).toBe('pack_saddle');
    expect(g.command({ type: 'horseBagTake', item: 'stone', qty: 50 } as never)).toBe(true);
    expect(g.command({ type: 'horseTackOff', slot: 'pack' } as never)).toBe(true);
    expect(count(s.inventory, 'pack_saddle')).toBe(1);
    expect(tackOf(h).pack).toBeUndefined();
  });

  it('only next to your own horse, on foot; one per slot', () => {
    const { g, s, h } = withHorse();
    h.x += 30;
    expect(g.command({ type: 'horseTackOn', item: 'horse_blanket' } as never)).toBe(false);
    expect(count(s.inventory, 'horse_blanket')).toBe(1);
    h.x -= 30;
    expect(g.command({ type: 'horseTackOn', item: 'horse_blanket' } as never)).toBe(true);
    s.inventory.push({ id: 'horse_blanket', qty: 1 } as never);
    expect(g.command({ type: 'horseTackOn', item: 'horse_blanket' } as never)).toBe(false);
    expect(count(s.inventory, 'horse_blanket')).toBe(1);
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
    expect(tackOf(g2.state.horses[0]).pack?.id).toBe('pack_saddle');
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

  it('stage 2: put on moves the exact graded row (uid, grade, condition, maker), take off brings the same row back', () => {
    const { g, s, h } = withHorse();
    s.inventory = s.inventory.filter((r) => r.id !== 'pack_saddle');
    s.inventory.push({ id: 'pack_saddle', qty: 1, g: 1, dur: 150, uid: 'pA', by: 'p1' } as never, { id: 'pack_saddle', qty: 1, g: 3, dur: 90, uid: 'pB' } as never);
    expect(g.command({ type: 'horseTackOn', item: 'pack_saddle', uid: 'pA' } as never)).toBe(true);
    expect(tackOf(h).pack).toMatchObject({ uid: 'pA', g: 1, dur: 150, by: 'p1' });
    expect(s.inventory.some((r) => r.uid === 'pA')).toBe(false);
    expect(g.command({ type: 'horseTackOff', slot: 'pack' } as never)).toBe(true);
    expect(s.inventory.find((r) => r.uid === 'pA')).toMatchObject({ g: 1, dur: 150, by: 'p1' });
    // without a uid: the best working one (highest grade)
    expect(g.command({ type: 'horseTackOn', item: 'pack_saddle' } as never)).toBe(true);
    expect(tackOf(h).pack?.uid).toBe('pB');
  });

  it('stage 2: the grade scales the bonus; broken tack gives none (and is kept)', () => {
    const { g, s, h } = withHorse();
    s.inventory = s.inventory.filter((r) => r.id !== 'pack_saddle' && r.id !== 'horse_blanket');
    s.inventory.push({ id: 'pack_saddle', qty: 1, g: 4, dur: tackMax('pack_saddle', 4), uid: 'pL' } as never);
    expect(g.command({ type: 'horseTackOn', item: 'pack_saddle', uid: 'pL' } as never)).toBe(true);
    const leg = saddlebagCaps(h);
    expect(leg.slots).toBeGreaterThanOrEqual(PACK_SADDLE.slots);
    expect(leg.kg).toBeGreaterThan(PACK_SADDLE.kg);
    tackOf(h).pack!.dur = 0;
    expect(saddlebagCaps(h)).toEqual({ slots: 8, kg: 40 });
    expect(tackOf(h).pack?.uid).toBe('pL');
  });

  it('stage 2: tack wears by distance ridden; a loaded pack saddle wears faster than the blanket', () => {
    const { g, s, h } = withHorse();
    expect(g.command({ type: 'horseTackOn', item: 'pack_saddle' } as never)).toBe(true);
    expect(g.command({ type: 'horseTackOn', item: 'horse_blanket' } as never)).toBe(true);
    const pack0 = tackOf(h).pack!.dur!;
    const bl0 = tackOf(h).blanket!.dur!;
    s.player.mounted = true;
    const ev: never[] = [];
    itemsTick(s, 0.05, ev);
    for (let i = 0; i < 210; i++) {
      s.player.position.x += 1; // 210 m in the saddle
      itemsTick(s, 0.05, ev);
    }
    const pack = pack0 - tackOf(h).pack!.dur!;
    const bl = bl0 - tackOf(h).blanket!.dur!;
    expect(pack).toBeGreaterThanOrEqual(8); // 210 m / 25 m
    expect(bl).toBeGreaterThanOrEqual(5); // 210 m / 40 m
    expect(pack).toBeGreaterThan(bl);
  });

  it('stage 2: stage-1 tack (a bare id on the horse) becomes a Standard instance with a fresh uid; uids stay unique', () => {
    const g = createGame({ seed: 9, mapId: 'moontrail' } as never);
    const s = g.state;
    const h = s.horses[0]! as typeof s.horses[0] & { tack?: unknown };
    h.tamed = true;
    h.tack = { pack: 'pack_saddle' };
    g.tick(0.05);
    const r = tackOf(h).pack!;
    expect(r).toMatchObject({ id: 'pack_saddle', g: 0, dur: tackMax('pack_saddle') });
    expect(r.uid).toBeTruthy();
    const uids = allRows(s).map((x) => x.uid).filter(Boolean);
    expect(uids).toContain(r.uid);
    expect(new Set(uids).size).toBe(uids.length);
  });

  it('stage 2: a graded tack row survives save / load with grade, condition and uid', () => {
    const { g, s } = withHorse();
    s.inventory.push({ id: 'horse_blanket', qty: 1, g: 2, dur: 77, uid: 'bX' } as never);
    expect(g.command({ type: 'horseTackOn', item: 'horse_blanket', uid: 'bX' } as never)).toBe(true);
    const g2 = createGame({ seed: 9, mapId: 'moontrail' } as never);
    applySaveBlob(g2.state, deserializeSave(serializeState(s))!);
    expect(tackOf(g2.state.horses[0]).blanket).toMatchObject({ uid: 'bX', g: 2, dur: 77 });
  });
});

