/**
 * ITEMS I6: recipe graph audit (scripts/items-graph-core.ts) + the station unlock fix. Before I6 nothing ever added to
 * `state.unlockedRecipes`, so every recipe with `unlock: workbench|furnace` (furnace, ingot, brick, cabin, door lock,
 * workbench 2) was locked forever. Now a standing station opens them (shared/craft.ts unlockFromBuilds, from itemsTick).
 */
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { RECIPES } from '../shared/data.ts';
import { createGame } from '../shared/create-game.ts';
import { addItem, itemQty } from '../shared/inventory.ts';
import { recipeLocked, unlockFromBuilds } from '../shared/craft.ts';
import { checkInvariants } from '../shared/invariants.ts';
import { applySaveBlob, deserializeSave, serializeState } from '../shared/save.ts';
import { CODE_SINKS, STARTER, audit, renderGraphMd } from '../scripts/items-graph-core.ts';
import type { GameState } from '../shared/types.ts';

const locked = (s: GameState, id: string) => recipeLocked(s, RECIPES.find((r) => r.id === id)!);
/** A world without stations (villages stand with a workbench from the start, and that opens the furnace too). */
function bare(seed: number) {
  const g = createGame({ seed });
  g.state.builds = g.state.builds.filter((b) => !/workbench|furnace/.test(b.id));
  return g;
}
function build(s: GameState, id: string) {
  const p = s.player.position;
  s.builds.push({ uid: `b_${id}_${s.builds.length}`, id, mat: 'stone', x: p.x + 1, y: p.y, z: p.z + s.builds.length * 0.3, rot: 0 } as never);
}

describe('I6 recipe graph', () => {
  const a = audit();
  it('every recipe is reachable from the starter bag; no unobtainable ingredient, unknown item, dead end or cycle', () => {
    expect(a.unreachable).toEqual([]);
    expect(a.unobtainable).toEqual([]);
    expect(a.unknownItems).toEqual([]);
    expect(a.deadEnds).toEqual([]);
    expect(a.cycles).toEqual([]);
    expect(a.R.recipes.length).toBe(RECIPES.length);
  });
  it('gates are consistent with station tiers (cabin needs brick → furnace gate) and every station is known', () => {
    expect(a.gateMismatch).toEqual([]);
    expect(a.unknownStations).toEqual([]);
    expect(RECIPES.find((r) => r.id === 'craft_cabin')!.meta?.unlock).toBe('furnace');
  });
  it('every raw resource node is found in some region', () => {
    expect(Object.keys(a.mix).length).toBeGreaterThan(3);
    expect(a.regionless).toEqual([]);
  });
  it('the audit model matches the game: starter bag, code sinks really used in shared/', () => {
    const g = createGame({ seed: 1 });
    const bag: Record<string, number> = {};
    for (const r of g.state.inventory) bag[r.id] = (bag[r.id] ?? 0) + r.qty;
    expect(bag).toEqual(STARTER);
    const src = ['shared', 'shared/combat', 'shared/world'] // arrows: shared/combat/bow-draw.ts (RANGED-1); horseshoes: shared/world/horse-care.ts (WORLD H6c)
      .flatMap((d) => readdirSync(d).filter((f) => f.endsWith('.ts')).map((f) => readFileSync(`${d}/${f}`, 'utf8')))
      .join('\n');
    for (const id of Object.keys(CODE_SINKS)) expect(src.includes(`'${id}'`), id).toBe(true);
  });
  it('docs/ITEMS-GRAPH.md is up to date (node scripts/items-graph.mjs)', () => {
    expect(readFileSync('docs/ITEMS-GRAPH.md', 'utf8')).toBe(renderGraphMd());
  });
});

describe('I6 station unlock', () => {
  it('a new world: the village workbench already opens the furnace, silently', () => {
    const g = createGame({ seed: 1 });
    g.step();
    expect(locked(g.state, 'craft_furnace')).toBe(false);
    expect(g.events.some((e) => (e as { key?: string }).key === 'toast.recipes_unlocked')).toBe(false);
  });
  it('a workbench opens the furnace; a furnace opens ingot, brick, cabin, door lock, workbench 2; toast once', () => {
    const g = bare(1);
    const s = g.state;
    g.step();
    for (const id of ['craft_furnace', 'craft_ingot', 'craft_brick', 'craft_cabin']) expect(locked(s, id), id).toBe(true);
    build(s, 'workbench');
    g.step();
    expect(locked(s, 'craft_furnace')).toBe(false);
    expect(locked(s, 'craft_ingot')).toBe(true);
    build(s, 'furnace');
    build(s, 'campfire');
    g.step();
    for (const id of ['craft_ingot', 'craft_brick', 'craft_cabin', 'craft_door_lock', 'craft_workbench_2']) expect(locked(s, id), id).toBe(false);
    addItem(s.inventory, 'scrap' as never, 10);
    addItem(s.inventory, 'charcoal' as never, 5);
    g.command({ type: 'craft', recipeId: 'craft_ingot' } as never);
    g.command({ type: 'craft', recipeId: 'craft_brick' } as never);
    expect(itemQty(s.inventory, 'ingot' as never)).toBeGreaterThan(0);
    expect(itemQty(s.inventory, 'brick' as never)).toBeGreaterThan(0);
    expect(checkInvariants(s)).toEqual([]);
  });
  it('the toast fires on a new station, not on load; a loaded world re-derives its open recipes', () => {
    const g = bare(2);
    const s = g.state;
    const toasts = () => g.events.filter((e) => e.type === 'toast' && (e as { key?: string }).key === 'toast.recipes_unlocked').length;
    g.step();
    expect(toasts()).toBe(0);
    build(s, 'workbench');
    g.step();
    g.step();
    expect(toasts()).toBe(1);
    expect(unlockFromBuilds(s)).toEqual([]); // already opened by the tick
    expect(locked(s, 'craft_furnace')).toBe(false);
    const blob = deserializeSave(serializeState(s))!;
    const g2 = createGame({ seed: 2 });
    applySaveBlob(g2.state, blob);
    g2.step();
    expect(g2.events.filter((e) => e.type === 'toast' && (e as { key?: string }).key === 'toast.recipes_unlocked').length).toBe(0);
    expect(locked(g2.state, 'craft_furnace')).toBe(false);
  });
});
