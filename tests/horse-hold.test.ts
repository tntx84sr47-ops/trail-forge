import { describe, expect, it } from 'vitest';
import { holdMount } from '../shared/horse-aa.ts';

describe('holdMount', () => {
  it('puts the horse flag back when the player is still riding', () => {
    const horse = { mounted: false, tamed: true, summoned: true };
    const state = { player: { mounted: true, anim: 'idle' }, horses: [horse] };
    holdMount(state as never);
    expect(horse.mounted).toBe(true);
    expect(state.player.mounted).toBe(true);
    expect(state.player.anim).toBe('ride_horse');
  });

  it('leaves a real dismount down', () => {
    const horse = { mounted: false, tamed: true, summoned: true };
    const state = { player: { mounted: false, anim: 'idle' }, horses: [horse] };
    holdMount(state as never);
    expect(horse.mounted).toBe(false);
    expect(state.player.mounted).toBe(false);
  });
});
