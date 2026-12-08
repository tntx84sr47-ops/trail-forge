import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { stationYaw, stationOf, stationReaction, turnToward, craftParticle } from '../client/src/actors/craft-stage.ts';

// LEAD CRAFT-2 3b: the hero works AT the station; each craft style throws its own material.
describe('craft staging', () => {
  it('faces the nearest workbench for a workbench recipe, nothing for a hand recipe', () => {
    const g = createGame({ seed: 3 });
    const p = g.state.player.position;
    g.state.builds.push({ id: 'workbench', x: p.x + 3, y: p.y, z: p.z, uid: 'wb1' } as never);
    g.state.builds.push({ id: 'workbench', x: p.x - 8, y: p.y, z: p.z, uid: 'wb2' } as never);
    expect(stationYaw(g.state, 'craft_sling')).toBeCloseTo(Math.PI / 2, 5);
    expect(stationYaw(g.state, 'craft_plank')).toBeNull();
  });
  it('turns the short way and never overshoots', () => {
    expect(turnToward(3, -3, 0.1)).toBeCloseTo(3.1, 5);
    expect(turnToward(0, 0.05, 0.1)).toBeCloseTo(0.05, 5);
  });
  it('maps styles to materials', () => {
    expect(craftParticle('craft_plank').kind).toBe('wood');
    expect(craftParticle('craft_ingot')).toMatchObject({ kind: 'spark', metal: true });
    expect(craftParticle('craft_bread').kind).toBe('smoke');
    expect(craftParticle('craft_flour').kind).toBe('dust');
    expect(craftParticle('craft_rope').kind).toBe('rope');
  });
  it('the station reacts to the stroke: embers over the furnace, steam over the cooking fire, dust at the bench', () => {
    const g = createGame({ seed: 3 });
    const p = g.state.player.position;
    g.state.builds.push({ id: 'furnace', x: p.x + 2, y: p.y, z: p.z, uid: 'fu1' } as never);
    expect(stationOf(g.state, 'craft_ingot')).toMatchObject({ x: p.x + 2, kind: 'furnace' });
    expect(stationOf(g.state, 'craft_plank')).toBeNull();
    expect(stationReaction('furnace')).toMatchObject({ kind: 'spark' });
    expect(stationReaction('campfire')).toMatchObject({ kind: 'smoke' });
    expect(stationReaction('workbench')).toMatchObject({ kind: 'dust' });
    expect(stationReaction('none')).toBeNull();
    for (const k of ['furnace', 'campfire', 'workbench', 'workbench_2']) expect(stationReaction(k)!.n).toBeLessThanOrEqual(6);
  });
});
