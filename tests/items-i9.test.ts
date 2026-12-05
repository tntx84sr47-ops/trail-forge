/**
 * ITEMS I9: crop / food quality. A harvest keeps its fiber and adds graded vegetables (Standard / Good / Excellent) whose odds
 * follow the harvester's farmer rank, the Florida season and wood-ash fertilizer; eating scales with the grade.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { FARM_CFG } from '../shared/data.ts';
import { addItem, plainTotal } from '../shared/inventory.ts';
import { checkInvariants } from '../shared/invariants.ts';
import { applySaveBlob, deserializeSave, serializeState } from '../shared/save.ts';
import { DAY_SEC } from '../shared/building.ts';
import { SEASON_DAYS } from '../shared/seasons.ts';
import {
  CROP_HUNGER, CROP_ITEM, CROP_QTY, addCrop, cropOdds, cropScore, rollCrop, type CropGrade,
} from '../shared/crops.ts';
import type { FarmPlot, GameEvent, GameState } from '../shared/types.ts';

type G = ReturnType<typeof createGame>;
function farmGame(seed = 5, mapId?: string): { g: G; plot: FarmPlot } {
  const g = createGame({ seed, ...(mapId ? { mapId: mapId as never } : {}) });
  const s = g.state;
  const p = s.player.position;
  const plot: FarmPlot = { id: 'fz', x: p.x + 1, z: p.z, growT: 30, ready: false };
  s.farms.push(plot);
  return { g, plot };
}
const veg = (s: GameState) => s.inventory.filter((r) => r.id === CROP_ITEM).map((r) => [r.g, r.qty]);
const toasts = (g: G) => (g.drainEvents() as GameEvent[]).filter((e) => e.type === 'toast').map((e) => (e as { key: string }).key);
function harvest(g: G, plot: FarmPlot) {
  plot.ready = true;
  plot.growT = 0;
  g.command({ type: 'action' });
}

describe('I9 crop odds', () => {
  it('three grades; odds sum to 1 and are monotone in the score (Excellent and Good+Excellent rise)', () => {
    let prev = cropOdds(0);
    expect(prev[2]).toBe(0);
    for (let i = 1; i <= 100; i++) {
      const o = cropOdds(i / 100);
      expect(o[0] + o[1] + o[2]).toBeCloseTo(1, 12);
      for (const x of o) expect(x).toBeGreaterThanOrEqual(0);
      expect(o[2]).toBeGreaterThanOrEqual(prev[2]);
      expect(o[1] + o[2]).toBeGreaterThanOrEqual(prev[1] + prev[2] - 1e-12);
      prev = o;
    }
    expect(cropOdds(1)[0]).toBeCloseTo(0, 12);
    expect(rollCrop([0.5, 0.3, 0.2], 0.49)).toBe(0);
    expect(rollCrop([0.5, 0.3, 0.2], 0.79)).toBe(1);
    expect(rollCrop([0.5, 0.3, 0.2], 0.99)).toBe(2);
  });
  it('score: farmer rank and fertilizer raise it; the Florida wet season helps, the dry one lowers it except in Family', () => {
    const { g, plot } = farmGame();
    const s = g.state;
    expect(cropScore(s, plot)).toBe(0);
    s.skills.hero!.farmer = 5;
    expect(cropScore(s, plot)).toBeCloseTo(0.6, 9);
    plot.fert = 1;
    expect(cropScore(s, plot)).toBeCloseTo(0.9, 9);
    const fl = farmGame(5, 'florida');
    const fs = fl.g.state;
    fs.skills.hero!.farmer = 2;
    fs.simTime = 0; // day 0: wet
    expect(cropScore(fs, fl.plot)).toBeCloseTo(0.34, 9);
    fs.simTime = DAY_SEC * SEASON_DAYS + 1; // dry
    fs.familyMode = false;
    expect(cropScore(fs, fl.plot)).toBeCloseTo(0.14, 9);
    fs.familyMode = true;
    expect(cropScore(fs, fl.plot)).toBeCloseTo(0.24, 9);
  });
});

describe('I9 harvest', () => {
  it('a harvest keeps the plot fiber and adds graded vegetables; a toast names the grade; deterministic per seed', () => {
    const run = (seed: number) => {
      const { g, plot } = farmGame(seed);
      const s = g.state;
      const fiber = plainTotal(s.inventory, 'fiber');
      g.drainEvents();
      harvest(g, plot);
      expect(plainTotal(s.inventory, 'fiber')).toBe(fiber + FARM_CFG.yieldQty);
      const v = veg(s);
      expect(v.length).toBe(1);
      expect(v[0]![1]).toBe(CROP_QTY);
      expect(toasts(g).some((k) => /^toast\.crop_(standard|good|excellent)$/.test(k))).toBe(true);
      expect(checkInvariants(s)).toEqual([]);
      return v[0]![0];
    };
    for (const seed of [1, 2, 3, 4]) expect(run(seed)).toBe(run(seed));
  });
  it('over many harvests: a fertilized rank 5 farmer gets far more Good/Excellent than a novice on bare soil', () => {
    const tally = (rank: number, fert: boolean) => {
      const { g, plot } = farmGame(9);
      const s = g.state;
      s.skills.hero!.farmer = rank;
      addItem(s.inventory, 'charcoal' as never, 400);
      const n: number[] = [0, 0, 0];
      for (let i = 0; i < 300; i++) {
        if (fert) {
          plot.ready = false;
          g.command({ type: 'farmFertilize' } as never);
        }
        harvest(g, plot);
      }
      for (const r of s.inventory) if (r.id === CROP_ITEM) n[r.g ?? 0] += r.qty / CROP_QTY;
      return n;
    };
    const novice = tally(0, false);
    const master = tally(5, true);
    expect(novice[2]).toBe(0); // score 0: Excellent impossible
    expect(novice[0]).toBeGreaterThan(200);
    expect(master[2]).toBeGreaterThan(120);
    expect(master[1] + master[2]).toBeGreaterThan(280);
  });
  it('fertilize: one charcoal on a growing plot in reach, once; refused far away, on a ripe plot, or without charcoal', () => {
    const { g, plot } = farmGame(6);
    const s = g.state;
    g.drainEvents();
    expect(g.command({ type: 'farmFertilize' } as never)).toBe(false);
    expect(toasts(g)).toContain('toast.need');
    addItem(s.inventory, 'charcoal' as never, 3);
    expect(g.command({ type: 'farmFertilize' } as never)).toBe(true);
    expect(plot.fert).toBe(1);
    expect(plainTotal(s.inventory, 'charcoal')).toBe(2);
    expect(g.command({ type: 'farmFertilize' } as never)).toBe(false);
    expect(toasts(g)).toContain('toast.fert_done');
    harvest(g, plot);
    expect(plot.fert).toBeUndefined(); // used up by the harvest
    plot.ready = true;
    expect(g.command({ type: 'farmFertilize' } as never)).toBe(false);
    expect(toasts(g)).toContain('toast.fert_ready');
    s.player.position.x += 50;
    expect(g.command({ type: 'farmFertilize' } as never)).toBe(false);
    expect(toasts(g)).toContain('toast.fert_far');
    expect(plainTotal(s.inventory, 'charcoal')).toBe(2);
  });
});

describe('I9 eating and saves', () => {
  it('eating scales with the grade (Excellent also heals); the bag Eat button eats the lowest grade first', () => {
    const eat = (gr: CropGrade) => {
      const g = createGame({ seed: 1 });
      const s = g.state;
      addCrop(s.inventory, gr, 1);
      s.vitals.hunger = 10;
      s.vitals.hp = 50;
      expect(g.command({ type: 'eatCrop', g: gr } as never)).toBe(true);
      expect(veg(s)).toEqual([]);
      return [s.vitals.hunger - 10, s.vitals.hp - 50];
    };
    expect(eat(0)).toEqual([CROP_HUNGER, 0]);
    expect(eat(1)).toEqual([Math.round(CROP_HUNGER * 1.25), 0]);
    expect(eat(2)[0]).toBe(CROP_HUNGER * 1.5);
    expect(eat(2)[1]).toBeGreaterThan(0);
    const g = createGame({ seed: 2 });
    const s = g.state;
    addCrop(s.inventory, 2, 1);
    addCrop(s.inventory, 1, 2);
    addCrop(s.inventory, 1, 1); // merges with the same grade, never with another
    expect(veg(s)).toEqual([[2, 1], [1, 3]]);
    g.command({ type: 'useItem', itemId: CROP_ITEM } as never);
    expect(veg(s)).toEqual([[2, 1], [1, 2]]);
    expect(g.command({ type: 'eatCrop', g: 0 } as never)).toBe(false);
  });
  it('graded vegetables and a fertilized plot survive save → load; old plots without the fields still grow and harvest', () => {
    const { g, plot } = farmGame(7);
    const s = g.state;
    addCrop(s.inventory, 2, 3);
    plot.fert = 1;
    const g2 = createGame({ seed: 7 });
    applySaveBlob(g2.state, deserializeSave(serializeState(s))!);
    expect(veg(g2.state)).toEqual([[2, 3]]);
    expect(g2.state.farms.find((f) => f.id === 'fz')!.fert).toBe(1);
    const old = g2.state.farms.find((f) => f.id === 'fz')!;
    delete old.fert;
    delete old.hv;
    harvest(g2, old);
    expect(old.hv).toBe(1);
    expect(checkInvariants(g2.state)).toEqual([]);
  });
});
