import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { remoteGearOf } from '../shared/remote-gear.ts';

describe('G194 remote wearGear from state slices', () => {
  it('reads activeId equipment from the top-level fields', () => {
    const g = createGame({ seed: 'g194a', mapId: 'moontrail' });
    g.state.equipment = { head: 'cloth_hat', chest: 'hide_vest' };
    g.state.equipQ = { head: { g: 2, dur: 1 } };
    const gear = remoteGearOf(g.state, g.state.activeId)!;
    expect(gear.equipment.head).toBe('cloth_hat');
    expect(gear.equipment.chest).toBe('hide_vest');
    expect(gear.grades.head).toBe(2);
    expect(gear.sig).toContain('head:cloth_hat:2');
  });

  it('reads peer equipment from slices', () => {
    const g = createGame({ seed: 'g194b', mapId: 'moontrail' });
    const peer = 'peer_1';
    g.state.slices[peer] = {
      ...(g.state.slices[peer] ?? {}),
      equipment: { bag: 'ranger_bag', feet: 'trail_boots' },
      equipQ: { bag: { g: 1, dur: 1 } },
      inventory: [],
      coins: 0,
      hotbar: [],
      hotbarIndex: 0,
      activeSlot: null,
      craftQueue: [],
      toolDurability: {},
      panel: null,
      dialog: null,
      walkTarget: null,
      input: { moveX: 0, moveZ: 0, wantJump: false, walkDriven: false },
    } as never;
    const gear = remoteGearOf(g.state, peer)!;
    expect(gear.equipment.bag).toBe('ranger_bag');
    expect(gear.equipment.feet).toBe('trail_boots');
    expect(gear.grades.bag).toBe(1);
    expect(remoteGearOf(g.state, 'missing')).toBeNull();
  });
});
