import { describe, it, expect } from 'vitest';
import { createGame, addItem } from '../shared/index.ts';

describe('K3 action events feed the juice layer', () => {
  it('every gather hit reports kind, item, qty, position; the last hit is flagged felled', () => {
    for (const [kind, slot] of [['tree', 0], ['stone', 1], ['fiber', 2]] as const) {
      const g = createGame({ seed: 99, mapId: 'moontrail' });
      const node = g.state.resources.find((r) => r.kind === kind && r.hp > 0)!;
      g.state.player.position.x = node.x + 1;
      g.state.player.position.z = node.z;
      g.state.npcs = []; // villagers also harvest nearby nodes; isolate the player's own hits
      g.command({ type: 'hotbar', slot });
      const hits: any[] = [];
      // Timed gathering (owner rule): hold Action, one gatherHit per ≥1 s work cycle
      for (let i = 0; i < 800 && node.hp > 0; i++) {
        g.command({ type: 'action' });
        g.tick(0.05);
        hits.push(...g.drainEvents().filter((e) => e.type === 'gatherHit' && e.x === node.x && e.z === node.z));
      }
      expect(hits.length, kind).toBeGreaterThanOrEqual(2);
      expect(hits.every((h) => h.kind === kind && h.qty > 0 && Number.isFinite(h.x) && typeof h.item === 'string')).toBe(true);
      expect(hits.filter((h) => h.felled).length).toBe(1);
      expect(hits[hits.length - 1].felled).toBe(true);
    }
  });

  it('crafting and placing emit a craft event', () => {
    const g = createGame({ seed: 99, mapId: 'moontrail' });
    addItem(g.state.inventory, 'wood', 10);
    addItem(g.state.inventory, 'stone', 4);
    g.drainEvents();
    g.command({ type: 'craft', recipeId: 'craft_campfire' });
    expect(g.drainEvents().some((e) => e.type === 'craft')).toBe(true);
    g.command({ type: 'craft', recipeId: 'craft_plank' });
    expect(g.drainEvents().some((e) => e.type === 'craft' && e.item === 'plank')).toBe(true);
  });
});
