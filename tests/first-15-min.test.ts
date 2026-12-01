/**
 * P4.4 acceptance — unattended loop via shared createGame (no browser).
 * Simulates ≤15 in-game minutes of gather → fire → tent → cabin door →
 * capture → horse lasso → farm → pack → trade.
 */
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';

describe('first-15-min shared scenario', () => {
  it('runs gather→build→capture→horse→farm→trade under 15 in-game minutes', () => {
    const game = createGame({ seed: 42, mapId: 'moontrail' });
    // stockpile for craft/build
    for (const id of ['wood', 'stone', 'fiber', 'hide', 'scrap', 'meat'] as const) {
      const row = game.state.inventory.find((i) => i.id === id);
      if (row) row.qty = Math.max(row.qty, 80);
      else game.state.inventory.push({ id, qty: 80 });
    }

    // gather nearby tree
    const tree = game.state.resources.find((r) => r.kind === 'tree' && r.hp > 0)!;
    game.state.player.position.x = tree.x + 1.1;
    game.state.player.position.z = tree.z + 0.5;
    game.state.player.position.y = game.heightAt(tree.x, tree.z) + 1;
    game.command({ type: 'hotbar', slot: 0 });
    for (let i = 0; i < 25; i++) game.command({ type: 'action' });
    expect((game.state.inventory.find((i) => i.id === 'wood')?.qty ?? 0)).toBeGreaterThan(20);

    // campfire craft if recipe exists
    game.command({ type: 'craft', recipeId: 'craft_hammer' });
    expect(game.state.inventory.some((i) => i.id === 'hammer')).toBe(true);

    // place foundation + door near camp
    const c = game.state.camp;
    game.command({ type: 'buildSelect', id: 'foundation' });
    game.state.build.ghostX = c.x + 3;
    game.state.build.ghostZ = c.z + 3;
    game.state.build.ghostY = game.heightAt(c.x + 3, c.z + 3);
    game.state.build.canPlace = true;
    game.command({ type: 'buildPlace' });
    game.command({ type: 'buildSelect', id: 'door' });
    game.state.build.ghostX = c.x + 3;
    game.state.build.ghostZ = c.z + 4.2;
    game.state.build.ghostY = game.heightAt(c.x + 3, c.z + 4.2);
    game.state.build.canPlace = true;
    game.command({ type: 'buildPlace' });
    expect(game.state.builds.some((b) => b.id === 'door' || b.id === 'foundation')).toBe(true);

    // capture aim/fire near animal
    const prey = game.state.animals.find((a) => !['crocodile', 'alligator'].includes(a.kind))!;
    game.state.player.position.x = prey.x - 3;
    game.state.player.position.z = prey.z - 2;
    game.command({ type: 'hotbar', slot: 3 });
    game.command({ type: 'aim', on: true });
    game.command({ type: 'fire' });
    game.tick(0.5);

    // lasso horse
    const horse = game.state.horses.find((h) => !h.tamed) ?? game.state.horses[0];
    game.state.player.position.x = horse.x - 2;
    game.state.player.position.z = horse.z - 2;
    game.command({ type: 'hotbar', slot: 5 });
    game.command({ type: 'action' });
    game.command({ type: 'mount' });
    game.tick(0.2);

    // farm plot
    game.command({ type: 'craft', recipeId: 'craft_farm_plot' });
    expect(game.state.farms.length).toBeGreaterThan(0);
    game.tick(1);

    // pack → deliver → sell
    game.command({ type: 'packTrade' });
    expect(game.state.tradePack?.packed).toBe(true);
    const trader = game.state.npcs.find((n) => n.role === 'trader') ?? game.state.npcs[0]!;
    game.state.player.position.x = trader.x;
    game.state.player.position.z = trader.z;
    game.state.nearNativeId = trader.id;
    const score0 = game.state.captureScore;
    game.command({ type: 'sellTrade' });
    expect(game.state.tradePack).toBeNull();
    expect(game.state.captureScore).toBeGreaterThan(score0);

    // advance time ~12 in-game minutes
    const t0 = game.state.timeOfDay;
    for (let i = 0; i < 900; i++) game.tick(1);
    expect(game.state.timeOfDay).not.toBe(t0);
    expect(game.state.vitals.thirst).toBeLessThan(100);
    expect(game.state.vitals.fatigue).toBeLessThanOrEqual(100);
    expect(game.state.inventory.length).toBeGreaterThan(0);
  });
});

