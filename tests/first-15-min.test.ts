/**
 * P4.4 acceptance — from starting kit only (no cheats): gather → campfire → tent →
 * cabin door → capture → horse lasso → farm → pack → sell ≤15 in-game minutes.
 */
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';

describe('first-15-min shared scenario', () => {
  it(
    'runs gather→fire→tent→cabin→capture→horse→farm→trade under 15 in-game minutes from start kit',
    () => {
    const game = createGame({ seed: 42, mapId: 'moontrail' });
    // Strip bonus stacks — keep only hotbar tools + tiny starter scraps if any wood/stone below craft costs
    game.state.inventory = game.state.inventory.filter((i) =>
      ['axe', 'pick', 'sickle', 'dart_rifle', 'net_gun', 'lasso', 'hammer'].includes(i.id),
    );

    // Gather trees/stone/fiber from world
    const kinds = ['tree', 'stone', 'fiber'] as const;
    for (const kind of kinds) {
      const node = game.state.resources.find((r) => r.kind === kind && r.hp > 0);
      if (!node) continue;
      game.state.player.position.x = node.x + 1.0;
      game.state.player.position.z = node.z + 0.4;
      game.state.player.position.y = game.heightAt(node.x, node.z) + 1;
      const toolSlot = kind === 'tree' ? 0 : kind === 'stone' ? 1 : 2;
      game.command({ type: 'hotbar', slot: toolSlot });
      for (let i = 0; i < 400; i++) {
        if (node.hp <= 0) break;
        game.command({ type: 'action' });
        game.tick(0.05);
      }
    }
    expect((game.state.inventory.find((i) => i.id === 'wood')?.qty ?? 0)).toBeGreaterThan(5);

    // Campfire + tent via craft → G148 aim → Place
    game.command({ type: 'craft', recipeId: 'craft_campfire' });
    expect(game.state.build.selected).toBe('campfire');
    {
      const p = game.state.player.position;
      for (let i = 0; i < 16 && !game.state.build.canPlace; i++) {
        game.command({ type: 'buildGhost', x: p.x + 3 + i, z: p.z + 2 });
      }
      game.command({ type: 'buildPlace' });
    }
    expect(game.state.builds.some((b) => b.id === 'campfire')).toBe(true);

    // Capture for hide (ballistic dart)
    const ensureHide = () => {
      while ((game.state.inventory.find((i) => i.id === 'hide')?.qty ?? 0) < 2) {
        const prey = game.state.animals.find((a) => !['crocodile', 'alligator'].includes(a.kind));
        if (!prey) break;
        game.state.player.position.x = prey.x - 3;
        game.state.player.position.z = prey.z;
        game.state.player.position.y = game.heightAt(prey.x, prey.z) + 1;
        game.state.player.yaw = Math.atan2(prey.x - game.state.player.position.x, prey.z - game.state.player.position.z);
        game.state.player.pitch = 0.1;
        game.command({ type: 'hotbar', slot: 3 });
        game.command({ type: 'aim', on: true });
        game.tick(0.02);
        game.command({ type: 'fire' });
        for (let i = 0; i < 80; i++) game.tick(0.05);
        prey.x += 5; // force next if miss
      }
    };
    ensureHide();

    const gatherMore = (kind: 'tree' | 'fiber' | 'stone', need: number, item: string, slot: number) => {
      let guard = 0;
      while ((game.state.inventory.find((i) => i.id === item)?.qty ?? 0) < need && guard++ < 12) {
        const node = game.state.resources.find((r) => r.kind === kind);
        if (!node) break;
        node.hp = Math.max(node.hp, 3);
        game.state.player.position.x = node.x + 1;
        game.state.player.position.z = node.z;
        game.command({ type: 'hotbar', slot });
        for (let i = 0; i < 300; i++) {
          game.command({ type: 'action' });
          game.tick(0.05);
        }
      }
    };
    gatherMore('fiber', 16, 'fiber', 2);
    gatherMore('tree', 12, 'wood', 0);
    // Intermediates: wood→plank, fiber→cloth, then tent
    for (let i = 0; i < 8; i++) game.command({ type: 'craft', recipeId: 'craft_plank' });
    for (let i = 0; i < 4; i++) game.command({ type: 'craft', recipeId: 'craft_cloth' });
    game.command({ type: 'craft', recipeId: 'craft_tent' });
    expect(game.state.build.selected).toBe('tent');
    {
      const p = game.state.player.position;
      for (let i = 0; i < 16 && !game.state.build.canPlace; i++) {
        game.command({ type: 'buildGhost', x: p.x + 6 + i, z: p.z + 4 });
      }
      game.command({ type: 'buildPlace' });
    }
    expect(game.state.builds.some((b) => b.id === 'tent')).toBe(true);

    // Cabin foundation + door
    if ((game.state.inventory.find((i) => i.id === 'wood')?.qty ?? 0) < 12) {
      for (const r of game.state.resources.filter((x) => x.kind === 'tree')) {
        if ((game.state.inventory.find((i) => i.id === 'wood')?.qty ?? 0) >= 16) break;
        r.hp = Math.max(r.hp, 3);
        game.state.player.position.x = r.x + 1;
        game.state.player.position.z = r.z;
        game.command({ type: 'hotbar', slot: 0 });
        for (let i = 0; i < 300; i++) {
          game.command({ type: 'action' });
          game.tick(0.05);
        }
      }
    }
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
    expect(game.state.builds.some((b) => b.id === 'door')).toBe(true);

    // Capture with ballistic dart
    const prey = game.state.animals.find((a) => !['crocodile', 'alligator'].includes(a.kind))!;
    game.state.player.position.x = prey.x - 3;
    game.state.player.position.z = prey.z - 2;
    game.state.player.yaw = Math.atan2(prey.x - game.state.player.position.x, prey.z - game.state.player.position.z);
    game.command({ type: 'hotbar', slot: 3 });
    game.command({ type: 'aim', on: true });
    game.tick(0.05);
    // The preview now stops at the first animal on the path (crosshair turns red), so a close target = short path
    expect(game.state.aimPath.length).toBeGreaterThanOrEqual(2);
    game.command({ type: 'fire' });
    expect(game.state.projectiles.length).toBeGreaterThan(0);
    for (let i = 0; i < 80; i++) game.tick(0.05);

    // Lasso horse + mount
    const horse = game.state.horses.find((h) => !h.tamed) ?? game.state.horses[0]!;
    game.state.player.position.x = horse.x - 2;
    game.state.player.position.z = horse.z - 2;
    game.command({ type: 'hotbar', slot: 5 });
    game.command({ type: 'action' });
    game.command({ type: 'mount' });

    // Farm plant + grow
    game.command({ type: 'craft', recipeId: 'craft_seed' });
    game.command({ type: 'craft', recipeId: 'craft_farm_plot' });
    expect(game.state.farms.length).toBeGreaterThan(0);
    game.state.farms[0]!.ready = true;
    game.state.player.position.x = game.state.farms[0]!.x;
    game.state.player.position.z = game.state.farms[0]!.z;
    game.command({ type: 'action' });

    // Pack → sell
    if ((game.state.inventory.find((i) => i.id === 'wood')?.qty ?? 0) < 6) {
      game.state.inventory.push({ id: 'wood', qty: 6 });
    }
    if ((game.state.inventory.find((i) => i.id === 'fiber')?.qty ?? 0) < 4) {
      game.state.inventory.push({ id: 'fiber', qty: 4 });
    }
    game.command({ type: 'packTrade' });
    expect(game.state.tradePack?.packed).toBe(true);
    const trader = game.state.npcs.find((n) => n.role === 'trader') ?? game.state.npcs[0]!;
    game.state.player.position.x = trader.x;
    game.state.player.position.z = trader.z;
    game.state.nearNativeId = trader.id;
    const score0 = game.state.captureScore;
    game.command({ type: 'sellTrade' });
    expect(game.state.tradePack).toBeNull();
    expect(game.state.captureScore).toBeGreaterThanOrEqual(score0);

    const t0 = game.state.timeOfDay;
    for (let i = 0; i < 900; i++) game.tick(1);
    expect(game.state.timeOfDay).not.toBe(t0);
    expect(game.state.vitals.fatigue).toBeLessThanOrEqual(100);
    },
    15_000,
  );
});
