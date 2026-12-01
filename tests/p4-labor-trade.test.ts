import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';

describe('P4 labor / thirst / trade packs / husbandry', () => {
  it('tracks thirst drain and drink restore', () => {
    const g = createGame({ seed: 3 });
    expect(g.state.vitals.thirst).toBe(100);
    for (let i = 0; i < 200; i++) g.tick(1);
    expect(g.state.vitals.thirst).toBeLessThan(100);
    g.state.inventory.push({ id: 'water_skin', qty: 1 });
    g.command({ type: 'drink' });
    expect(g.state.vitals.thirst).toBeGreaterThan(50);
  });

  it('regens labor online and spends on packTrade', () => {
    const g = createGame({ seed: 3 });
    expect(g.state.labor.points).toBeGreaterThan(50);
    g.state.labor.points = 20;
    for (const id of ['wood', 'fiber'] as const) {
      const row = g.state.inventory.find((i) => i.id === id);
      if (row) row.qty = 20;
      else g.state.inventory.push({ id, qty: 20 });
    }
    g.command({ type: 'packTrade' });
    expect(g.state.tradePack?.packed).toBe(true);
    expect(g.state.labor.points).toBeLessThan(20);
    expect(g.state.inventory.some((i) => i.id === 'trade_pack')).toBe(true);
  });

  it('sells trade pack near trader', () => {
    const g = createGame({ seed: 3 });
    for (const id of ['wood', 'fiber'] as const) {
      const row = g.state.inventory.find((i) => i.id === id);
      if (row) row.qty = 20;
      else g.state.inventory.push({ id, qty: 20 });
    }
    g.command({ type: 'packTrade' });
    const trader = g.state.npcs.find((n) => n.role === 'trader')!;
    g.state.player.position.x = trader.x;
    g.state.player.position.z = trader.z;
    g.state.nearNativeId = trader.id;
    const score0 = g.state.captureScore;
    g.command({ type: 'sellTrade' });
    expect(g.state.tradePack).toBeNull();
    expect(g.state.captureScore).toBeGreaterThan(score0);
  });

  it('blocks craft_trade_pack without labor', () => {
    const g = createGame({ seed: 3 });
    g.state.labor.points = 0;
    for (const id of ['wood', 'fiber', 'hide'] as const) {
      const row = g.state.inventory.find((i) => i.id === id);
      if (row) row.qty = 99;
      else g.state.inventory.push({ id, qty: 99 });
    }
    g.command({ type: 'craft', recipeId: 'craft_trade_pack' });
    expect(g.state.inventory.some((i) => i.id === 'trade_pack')).toBe(false);
  });

  it('farm craft creates plot and harvests when ready', () => {
    const g = createGame({ seed: 3 });
    for (const id of ['wood', 'fiber', 'plank'] as const) {
      const row = g.state.inventory.find((i) => i.id === id);
      if (row) row.qty = 20;
      else g.state.inventory.push({ id, qty: 20 });
    }
    g.command({ type: 'craft', recipeId: 'craft_farm_plot' });
    expect(g.state.farms.length).toBeGreaterThan(0);
    g.state.farms[0]!.ready = true;
    g.state.player.position.x = g.state.farms[0]!.x;
    g.state.player.position.z = g.state.farms[0]!.z;
    const fiber0 = g.state.inventory.find((i) => i.id === 'fiber')?.qty ?? 0;
    g.command({ type: 'action' });
    const fiber1 = g.state.inventory.find((i) => i.id === 'fiber')?.qty ?? 0;
    expect(fiber1).toBeGreaterThan(fiber0);
  });

  it('husbandry feed near pen can tame horse', () => {
    const g = createGame({ seed: 3 });
    const pen = g.state.builds.find((b) => b.id === 'pen') ?? {
      uid: 'pen1',
      id: 'pen' as const,
      mat: 'wood' as const,
      x: g.state.camp.x + 2,
      y: g.state.camp.y,
      z: g.state.camp.z + 2,
      rot: 0,
    };
    if (!g.state.builds.includes(pen as never)) g.state.builds.push(pen as never);
    g.state.inventory.push({ id: 'feed', qty: 2 });
    const wild = g.state.horses.find((h) => !h.tamed)!;
    wild.x = pen.x + 1;
    wild.z = pen.z + 1;
    g.state.player.position.x = pen.x;
    g.state.player.position.z = pen.z;
    g.command({ type: 'action' });
    expect(wild.tamed).toBe(true);
  });
});
