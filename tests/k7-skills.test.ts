import { describe, it, expect } from 'vitest';
import { createGame, serializeState, skillEffects, skillPointsFree } from '../shared/index.ts';

function game() {
  const g = createGame({ seed: 11, mapId: 'moontrail' });
  for (let i = 0; i < 5; i++) g.tick(0.1);
  return g;
}
const spend = (g: ReturnType<typeof game>, b: 'builder' | 'tracker' | 'trader' | 'farmer', n = 1) => {
  for (let i = 0; i < n; i++) g.command({ type: 'spendSkill', branch: b });
};

describe('K7 skills and roles', () => {
  it('a new character has no points; one point per level; no spending without points', () => {
    const g = game();
    expect(skillPointsFree(g.state, 'hero')).toBe(0);
    spend(g, 'builder');
    expect(g.state.skills.hero!.builder).toBe(0);
    g.state.vitals.level = 4;
    expect(skillPointsFree(g.state, 'hero')).toBe(3);
    spend(g, 'builder', 2);
    spend(g, 'trader');
    expect(g.state.skills.hero).toMatchObject({ builder: 2, trader: 1 });
    expect(skillPointsFree(g.state, 'hero')).toBe(0);
    g.command({ type: 'resetSkills' });
    expect(skillPointsFree(g.state, 'hero')).toBe(3);
  });

  it('rank is capped at 5', () => {
    const g = game();
    g.state.vitals.level = 20;
    spend(g, 'farmer', 9);
    expect(g.state.skills.hero!.farmer).toBe(5);
  });

  it('trader rank of ANY family member gives the whole clan better prices', () => {
    const buy = (rank: boolean) => {
      const g = game();
      g.state.vitals.level = 6;
      if (rank) {
        g.state.skills.jacqueline!.trader = 4;
      }
      const v = g.state.villages[0]!;
      v.stock.wood = 80; // E12: at 200 wood sits on the trader price floor, where no discount applies
      g.state.coins = 1000;
      g.state.player.position.x = v.center.x;
      g.state.player.position.z = v.center.z;
      g.command({ type: 'villageTrade', villageId: v.id, side: 'buy', key: 'wood', amount: 10 });
      return 1000 - g.state.coins;
    };
    expect(buy(true)).toBeLessThan(buy(false));
  });

  it('joint build: builders of the whole family multiply project deliveries', () => {
    const deliver = (ranks: [number, number]) => {
      const g = game();
      g.state.skills.hero!.builder = ranks[0];
      g.state.skills.jacqueline!.builder = ranks[1];
      const v = g.state.villages.find((x) => x.project) ?? g.state.villages[0]!;
      if (!v.project) return null;
      addWood(g);
      const before = v.project.delivered.wood ?? 0;
      g.command({ type: 'villageDeliver', villageId: v.id, key: 'wood', amount: 10 });
      return (v.project.delivered.wood ?? 0) - before;
    };
    const addWood = (g: ReturnType<typeof game>) => g.state.inventory.push({ id: 'wood', qty: 40 } as never);
    const none = deliver([0, 0]);
    const duo = deliver([2, 3]);
    expect(none).toBe(10);
    expect(duo).toBe(15);
    expect(skillEffects(Object.assign(game().state, {})).project).toBe(0);
  });

  it('farmer rank shortens ripening; tracker rank slows the stamina drain; two trained members share a stash', () => {
    const g = game();
    g.state.skills.hero!.farmer = 5;
    expect(skillEffects(g.state).farmCut).toBeCloseTo(0.5);
    g.state.skills.hero!.tracker = 3;
    expect(skillEffects(g.state).staminaCut).toBeCloseTo(0.3);
    expect(skillEffects(g.state).bagSlots).toBe(0);
    g.state.skills.jacqueline!.builder = 1;
    expect(skillEffects(g.state).bagSlots).toBe(4);
  });

  it('tracker: sprinting costs less stamina', () => {
    const drain = (rank: number) => {
      const g = game();
      g.state.skills.hero!.tracker = rank;
      g.state.vitals.stamina = g.state.vitals.maxStamina;
      for (let i = 0; i < 20; i++) {
        g.command({ type: 'move', x: 0, z: 1, sprint: true });
        g.tick(0.1);
      }
      return g.state.vitals.maxStamina - g.state.vitals.stamina;
    };
    expect(drain(5)).toBeLessThan(drain(0));
  });

  it('skills survive save and load', () => {
    const g = game();
    g.state.vitals.level = 5;
    spend(g, 'tracker', 2);
    const g2 = createGame({ seed: 11, mapId: 'moontrail' });
    g2.command({ type: 'importSave', code: serializeState(g.state) });
    expect(g2.state.skills.hero!.tracker).toBe(2);
  });
});
