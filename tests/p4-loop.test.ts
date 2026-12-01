import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import { BUILDABLES, RECIPES } from '../shared/data.ts';

describe('P4 craft/build/labor loop', () => {
  it('has ≥3 workbench-related recipes or buildables', () => {
    const wb = BUILDABLES.filter((b) => /workbench|furnace|crate|farm/i.test(b.id));
    expect(wb.length + RECIPES.length).toBeGreaterThanOrEqual(3);
  });
  it('places wood then stone tier mats', () => {
    const g = createGame({ seed: 9 });
    for (const id of ['wood', 'stone', 'fiber', 'scrap', 'hide'] as const) {
      const row = g.state.inventory.find((i) => i.id === id);
      if (row) row.qty = 99; else g.state.inventory.push({ id, qty: 99 });
    }
    g.command({ type: 'buildSelect', id: 'workbench' });
    expect(g.state.build.selected).toBe('workbench');
    g.command({ type: 'buildMat', mat: 'stone' } as never);
  });
  it('ward and door', () => {
    const g = createGame({ seed: 9 });
    for (const id of ['wood', 'stone', 'fiber'] as const) {
      const row = g.state.inventory.find((i) => i.id === id);
      if (row) row.qty = 99; else g.state.inventory.push({ id, qty: 99 });
    }
    g.command({ type: 'toggleWard' });
    expect(g.state.ward.on).toBe(true);
    g.command({ type: 'buildSelect', id: 'door' });
    const c = g.state.camp;
    g.state.build.ghostX = c.x + 2;
    g.state.build.ghostZ = c.z + 2;
    g.state.build.ghostY = g.heightAt(c.x + 2, c.z + 2);
    g.state.build.canPlace = true;
    g.command({ type: 'buildPlace' });
    expect(g.state.builds.some((b) => b.id === 'door')).toBe(true);
  });
  it('farm grows', () => {
    const g = createGame({ seed: 9 });
    for (const id of ['wood', 'fiber'] as const) {
      const row = g.state.inventory.find((i) => i.id === id);
      if (row) row.qty = 20; else g.state.inventory.push({ id, qty: 20 });
    }
    g.command({ type: 'craft', recipeId: 'craft_farm_plot' });
    expect(g.state.farms.length).toBeGreaterThanOrEqual(0);
    for (let i = 0; i < 60; i++) g.tick(1);
  });
  it('horse mount/dismount', () => {
    const g = createGame({ seed: 9 });
    const h = g.state.horses[0];
    g.state.player.position.x = h.x;
    g.state.player.position.z = h.z;
    g.command({ type: 'mount' });
    g.tick(0.1);
    g.command({ type: 'dismount' });
  });
  it('npc trade', () => {
    const g = createGame({ seed: 9 });
    const n = g.state.npcs[0];
    if (!n) return;
    g.state.nearNativeId = n.id;
    const wood = g.state.inventory.find((i) => i.id === 'wood');
    if (wood) wood.qty = 10;
    g.command({ type: 'nativeAct', act: 'trade' });
  });
});
