import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import type { PlacedBuild } from '../shared/types.ts';

// LEAD #366 integration: the real command path (what the HUD button and a room server send), not just the helpers.
const setup = () => {
  const g = createGame({ seed: 42 });
  const s = g.state, p = s.player.position;
  const wall: PlacedBuild = { uid: 'w1', id: 'wall', mat: 'wood', hp: 50, owner: s.activeId, x: p.x, y: p.y, z: p.z, rot: 0 };
  s.builds.push(wall);
  return { g, s, wall };
};
describe('buildUpgrade command', () => {
  it('upgrades a block next to the player and toasts; without materials nothing changes', () => {
    const { g, s, wall } = setup();
    s.inventory = [];
    g.command({ type: 'buildUpgrade', uid: 'w1', mat: 'stone' });
    expect(wall.mat).toBe('wood');
    s.inventory = [{ id: 'stone', qty: 6 }];
    g.command({ type: 'buildUpgrade', uid: 'w1', mat: 'stone' });
    expect(wall.mat).toBe('stone');
    expect(s.inventory.reduce((n, x) => n + x.qty, 0)).toBe(0);
  });
  it('a block of another player or out of reach is refused and nothing is charged', () => {
    const { g, s, wall } = setup();
    s.inventory = [{ id: 'stone', qty: 6 }];
    wall.owner = 'someone-else';
    g.command({ type: 'buildUpgrade', uid: 'w1', mat: 'stone' });
    expect(wall.mat).toBe('wood');
    wall.owner = s.activeId;
    wall.x += 20;
    g.command({ type: 'buildUpgrade', uid: 'w1', mat: 'stone' });
    expect(wall.mat).toBe('wood');
    expect(s.inventory[0]!.qty).toBe(6);
  });
});
