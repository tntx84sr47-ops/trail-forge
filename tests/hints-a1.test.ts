import { describe, it, expect } from 'vitest';
import {
  createGame,
  hintsFor,
  formatGoalLine,
  LOCAL_PLAYER_ID,
  PROGRESSION_GOALS,
  defaultGoalId,
  goalSatisfied,
  nearStation,
  recipeForGoal,
  canAfford,
} from '../shared/index.ts';

describe('A1 hintsFor craft clouds', () => {
  it('1. default goal is campfire; F5 promotes affordable goal into Can+✓', () => {
    const g = createGame({ seed: 1 });
    g.state.builds = g.state.builds.filter((b) => b.native); // keep village only
    expect(defaultGoalId(g.state)).toBe('campfire');
    const h = hintsFor(g.state, LOCAL_PLAYER_ID);
    // Start kit can already afford campfire → F5 moves it to craftable.ready and advances goal
    const campRecipe = recipeForGoal('campfire');
    if (campRecipe && canAfford(g.state, campRecipe.cost)) {
      expect(h.craftable.some((c) => c.id === 'campfire' && c.ready)).toBe(true);
      expect(h.goal?.id).not.toBe('campfire');
      expect(h.goal?.id).toBe('tent');
    } else {
      expect(h.goal?.id).toBe('campfire');
    }
  });

  it('2. craftable lists recipes affordable without station', () => {
    const g = createGame({ seed: 1 });
    g.state.inventory = [
      { id: 'wood', qty: 10 },
      { id: 'stone', qty: 5 },
      { id: 'plank', qty: 4 },
      { id: 'fiber', qty: 2 },
    ];
    const h = hintsFor(g.state, LOCAL_PLAYER_ID);
    expect(h.craftable.some((c) => c.recipeId === 'craft_campfire')).toBe(true);
    expect(h.craftable.some((c) => c.recipeId === 'craft_hammer')).toBe(true);
  });

  it('3. workbench recipes excluded without nearby workbench', () => {
    const g = createGame({ seed: 1 });
    g.state.builds = [];
    g.state.inventory = [
      { id: 'cloth', qty: 10 },
      { id: 'hide', qty: 2 },
      { id: 'wood', qty: 20 },
      { id: 'rope', qty: 4 },
      { id: 'leather', qty: 2 },
      { id: 'scrap', qty: 4 },
    ];
    const h = hintsFor(g.state, LOCAL_PLAYER_ID);
    expect(h.craftable.some((c) => c.recipeId === 'craft_bandage')).toBe(false);
    expect(h.craftable.some((c) => c.recipeId === 'craft_lasso')).toBe(false);
  });

  it('4. workbench nearby unlocks station crafts', () => {
    const g = createGame({ seed: 1 });
    const p = g.state.player.position;
    g.state.builds = [{ uid: 'wb', id: 'workbench', mat: 'wood', x: p.x + 2, y: p.y, z: p.z + 1, rot: 0 }];
    g.state.inventory = [
      { id: 'cloth', qty: 10 },
      { id: 'hide', qty: 2 },
    ];
    expect(nearStation(g.state, 'workbench')).toBe(true);
    const h = hintsFor(g.state, LOCAL_PLAYER_ID);
    expect(h.craftable.some((c) => c.recipeId === 'craft_bandage')).toBe(true);
  });

  it('5. tent goal shows have/need/missing like owner example shape', () => {
    const g = createGame({ seed: 1 });
    g.state.builds = [];
    g.state.craftGoalId = 'tent';
    g.state.inventory = [
      { id: 'plank', qty: 2 },
      { id: 'cloth', qty: 0 },
    ];
    const h = hintsFor(g.state, LOCAL_PLAYER_ID);
    expect(h.goal?.id).toBe('tent');
    expect(h.goal?.need.plank).toBe(6);
    expect(h.goal?.need.cloth).toBe(4);
    expect(h.goal?.have.plank).toBe(2);
    expect(h.goal?.have.cloth).toBe(0);
    expect(h.goal?.missing.plank).toBe(4);
    expect(h.goal?.missing.cloth).toBe(4);
    const line = formatGoalLine(h.goal!);
    expect(line).toContain('🛖');
    expect(line).toContain('🪚2/6');
    expect(line).toContain('🧵0/4');
    expect(line).toContain('🪚4');
    expect(line).toContain('🧵4');
  });

  it('6. after campfire crafted, auto goal advances to tent', () => {
    const g = createGame({ seed: 1 });
    g.state.builds = g.state.builds.filter((b) => b.native);
    g.state.inventory = [
      { id: 'wood', qty: 10 },
      { id: 'stone', qty: 5 },
    ];
    g.command({ type: 'craft', recipeId: 'craft_campfire' });
    for (let i = 0; i < 16 && !g.state.build.canPlace; i++) {
      g.command({ type: 'buildGhost', x: g.state.player.position.x + 4 + i, z: g.state.player.position.z + 2 });
    }
    g.command({ type: 'buildPlace' });
    expect(goalSatisfied(g.state, 'campfire')).toBe(true);
    expect(defaultGoalId(g.state)).toBe('tent');
  });

  it('7. pin cycleCraftGoal walks progression', () => {
    const g = createGame({ seed: 1 });
    g.state.craftGoalId = null;
    g.command({ type: 'cycleCraftGoal' });
    // GX3: first cycle pins the implied default (campfire), does not skip to tent
    expect(g.state.craftGoalId).toBe('campfire');
    const first = g.state.craftGoalId;
    g.command({ type: 'cycleCraftGoal' });
    expect(g.state.craftGoalId).not.toBe(first);
    expect(g.state.craftGoalId).toBe('tent');
    expect((PROGRESSION_GOALS as readonly string[]).includes(String(g.state.craftGoalId))).toBe(true);
  });

  it('8. setCraftGoal pins explicit id', () => {
    const g = createGame({ seed: 1 });
    g.command({ type: 'setCraftGoal', goalId: 'furnace' });
    expect(hintsFor(g.state, LOCAL_PLAYER_ID).goal?.id).toBe('furnace');
  });

  it('9. non-local player gets goal icon only (empty resource maps)', () => {
    const g = createGame({ seed: 1 });
    g.state.craftGoalId = 'tent';
    g.state.inventory = [{ id: 'wood', qty: 5 }];
    const h = hintsFor(g.state, 'npc-other');
    expect(h.craftable).toEqual([]);
    expect(h.goal?.id).toBe('tent');
    expect(h.goal?.icon).toBe('🛖');
    expect(Object.keys(h.goal?.have ?? {})).toHaveLength(0);
    expect(Object.keys(h.goal?.need ?? {})).toHaveLength(0);
    expect(Object.keys(h.goal?.missing ?? {})).toHaveLength(0);
  });

  it('10. craft updates craftable immediately after spend', () => {
    const g = createGame({ seed: 1 });
    g.state.builds = [];
    g.state.inventory = [
      { id: 'wood', qty: 3 },
      { id: 'stone', qty: 2 },
    ];
    expect(hintsFor(g.state, LOCAL_PLAYER_ID).craftable.some((c) => c.recipeId === 'craft_campfire')).toBe(true);
    g.command({ type: 'craft', recipeId: 'craft_campfire' });
    expect(canAfford(g.state, recipeForGoal('campfire')!.cost)).toBe(false);
    expect(hintsFor(g.state, LOCAL_PLAYER_ID).craftable.some((c) => c.recipeId === 'craft_campfire')).toBe(false);
  });

  it('11. speechBubble set on chat and clears after until', () => {
    const g = createGame({ seed: 1 });
    g.command({ type: 'chatSend', text: 'Hi!' });
    expect(g.state.speechBubble?.text).toBe('Hi!');
    expect(g.state.speechBubble!.until).toBeGreaterThan(Date.now());
    g.state.speechBubble = { text: 'Hi!', from: 'x', until: Date.now() - 1 };
    g.tick(0.016);
    expect(g.state.speechBubble).toBeNull();
  });

  it('12. lasso goal needs lasso item and tamed horse', () => {
    const g = createGame({ seed: 1 });
    g.state.craftGoalId = 'lasso';
    g.state.hotbar = g.state.hotbar.map(() => null);
    g.state.inventory = g.state.inventory.filter((i) => i.id !== 'lasso');
    g.state.horses.forEach((h) => {
      h.tamed = false;
    });
    expect(goalSatisfied(g.state, 'lasso')).toBe(false);
    g.state.inventory.push({ id: 'lasso', qty: 1 });
    g.state.horses[0]!.tamed = true;
    expect(goalSatisfied(g.state, 'lasso')).toBe(true);
  });

  it('13. farm_plot goal satisfied when farms exist', () => {
    const g = createGame({ seed: 1 });
    expect(goalSatisfied(g.state, 'farm_plot')).toBe(false);
    g.state.farms.push({ id: 'f0', x: 0, z: 0, growT: 0, ready: true });
    expect(goalSatisfied(g.state, 'farm_plot')).toBe(true);
  });

  it('14. progression order length is 10 and recipeForGoal covers each', () => {
    expect(PROGRESSION_GOALS).toHaveLength(10);
    for (const id of PROGRESSION_GOALS) {
      expect(recipeForGoal(id), id).toBeTruthy();
    }
  });
});
