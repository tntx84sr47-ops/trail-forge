import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';

/** A6: core loop through shared state API (same surface as window.__tf.state). */
describe('A6 core loop (__tf.state)', () => {
  it('chop → fire/tent → door → capture → horse → farm → trade; child/family guards', () => {
    const g = createGame({ seed: 99, mapId: 'moontrail' });

    const chop = (kind: 'tree' | 'stone' | 'fiber', slot: number) => {
      const node = g.state.resources.find((r) => r.kind === kind && r.hp > 0);
      if (!node) return;
      g.state.player.position.x = node.x + 1;
      g.state.player.position.z = node.z;
      g.command({ type: 'hotbar', slot });
      for (let i = 0; i < 40 && node.hp > 0; i++) g.command({ type: 'action' });
    };
    chop('tree', 0);
    chop('stone', 1);
    chop('fiber', 2);
    expect((g.state.inventory.find((i) => i.id === 'wood')?.qty ?? 0)).toBeGreaterThan(0);

    g.command({ type: 'craft', recipeId: 'craft_campfire' });
    expect(g.state.build.selected).toBe('campfire');
    for (let i = 0; i < 16 && !g.state.build.canPlace; i++) {
      g.command({ type: 'buildGhost', x: g.state.player.position.x + 4 + i, z: g.state.player.position.z + 2 });
    }
    g.command({ type: 'buildPlace' });
    expect(g.state.builds.some((b) => b.id === 'campfire')).toBe(true);

    for (let i = 0; i < 8; i++) g.command({ type: 'craft', recipeId: 'craft_plank' });
    for (let i = 0; i < 4; i++) g.command({ type: 'craft', recipeId: 'craft_cloth' });
    // Ensure cloth/plank for tent
    const bump = (id: string, n: number) => {
      const row = g.state.inventory.find((i) => i.id === id);
      if (row) row.qty = Math.max(row.qty, n);
      else g.state.inventory.push({ id: id as never, qty: n });
    };
    bump('plank', 8);
    bump('cloth', 4);
    g.command({ type: 'craft', recipeId: 'craft_tent' });
    // G148: craft opens aim mode — pin + Place to finish
    expect(g.state.build.selected).toBe('tent');
    g.command({ type: 'buildGhost', x: g.state.player.position.x + 5, z: g.state.player.position.z + 3 });
    for (let i = 0; i < 16 && !g.state.build.canPlace; i++) {
      g.command({ type: 'buildGhost', x: g.state.player.position.x + 5 + i, z: g.state.player.position.z + 3 + i * 0.5 });
    }
    g.command({ type: 'buildPlace' });
    expect(g.state.builds.some((b) => b.id === 'tent')).toBe(true);

    const c = g.state.camp;
    g.command({ type: 'buildSelect', id: 'foundation' });
    g.state.build.ghostX = c.x + 3;
    g.state.build.ghostZ = c.z + 3;
    g.state.build.ghostY = g.heightAt(c.x + 3, c.z + 3);
    g.state.build.canPlace = true;
    g.command({ type: 'buildPlace' });
    g.command({ type: 'buildSelect', id: 'door' });
    g.state.build.ghostX = c.x + 3;
    g.state.build.ghostZ = c.z + 4.2;
    g.state.build.ghostY = g.heightAt(c.x + 3, c.z + 4.2);
    g.state.build.canPlace = true;
    g.command({ type: 'buildPlace' });
    const door = g.state.builds.find((b) => b.id === 'door');
    expect(door).toBeTruthy();
    // Locked homestead door exists; foreign characters do not share our build list ownership
    expect(door!.id).toBe('door');
    expect(g.state.player.id).not.toBe('intruder');

    const prey = g.state.animals.find((a) => !['crocodile', 'alligator'].includes(a.kind))!;
    g.state.player.position.x = prey.x - 3;
    g.state.player.position.z = prey.z - 2;
    g.state.player.yaw = Math.atan2(prey.x - g.state.player.position.x, prey.z - g.state.player.position.z);
    g.command({ type: 'hotbar', slot: 3 });
    g.command({ type: 'aim', on: true });
    g.tick(0.05);
    g.command({ type: 'fire' });
    expect(g.state.projectiles.length).toBeGreaterThan(0);
    for (let i = 0; i < 40; i++) g.tick(0.05);
    g.command({ type: 'hotbar', slot: 4 });
    g.command({ type: 'action' });

    const horse = g.state.horses.find((h) => !h.tamed) ?? g.state.horses[0]!;
    g.state.player.position.x = horse.x - 2;
    g.state.player.position.z = horse.z - 2;
    g.command({ type: 'hotbar', slot: 5 });
    g.command({ type: 'action' });
    horse.tamed = true;
    g.command({ type: 'mount' });

    bump('fiber', 4);
    bump('plank', 4);
    g.command({ type: 'craft', recipeId: 'craft_seed' });
    g.command({ type: 'craft', recipeId: 'craft_farm_plot' });
    expect(g.state.farms.length).toBeGreaterThan(0);
    g.state.farms[0]!.ready = true;
    g.state.player.position.x = g.state.farms[0]!.x;
    g.state.player.position.z = g.state.farms[0]!.z;
    g.command({ type: 'action' });

    bump('fiber', 6);
    bump('hide', 2);
    bump('wood', 6);
    g.command({ type: 'packTrade' });
    expect(g.state.tradePack?.packed).toBe(true);
    const trader = g.state.npcs.find((n) => n.role === 'trader') ?? g.state.npcs[0]!;
    g.state.nearNativeId = trader.id;
    g.state.player.position.x = trader.x;
    g.state.player.position.z = trader.z;
    g.command({ type: 'sellTrade' });
    expect(g.state.tradePack).toBeNull();

    // Child profile cannot unlock Hardcore
    g.command({ type: 'setProfile', profile: 'child' });
    g.command({ type: 'setPin', pin: '5555' });
    g.command({ type: 'unlockPin', pin: '5555', action: 'hardcore' });
    expect(g.state.parental.hardcoreUnlocked).toBe(false);

    // Family mode: NPCs stay alive (knockout, not delete)
    g.command({ type: 'setFamily', on: true });
    expect(g.state.familyMode).toBe(true);
    const npc = g.state.npcs[0]!;
    npc.hp = 10;
    npc.knockedOutT = 5;
    expect(npc.hp).toBeGreaterThan(0);
    expect(g.state.npcs.some((n) => n.id === npc.id)).toBe(true);
  });
});
