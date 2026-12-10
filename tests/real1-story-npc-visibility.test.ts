import { describe, it, expect } from 'vitest';
import { storyNpcVisible } from '../client/src/mobs/story-npc-visibility.ts';

describe('REAL-1 P0 story NPC range visibility', () => {
  it('keeps the original first-sample cutoff and stable boundaries', () => {
    expect(storyNpcVisible(undefined,80)).toBe(true);
    expect(storyNpcVisible(undefined,80.01)).toBe(false);
    expect(storyNpcVisible(true,82)).toBe(true);
    expect(storyNpcVisible(true,82.01)).toBe(false);
    expect(storyNpcVisible(false,78)).toBe(false);
    expect(storyNpcVisible(false,77.99)).toBe(true);
  });
  it('does not flicker with 240 near-boundary samples in either initial state', () => {
    for (const initial of [true,false]) {
      let shown=initial;
      for(let i=0;i<240;i++){
        shown=storyNpcVisible(shown,i%2?80.1:79.9);
        expect(shown).toBe(initial);
      }
    }
  });
  it('preserves the old result outside the band and recovers from invalid distance', () => {
    for(const prior of [true,false,undefined]){
      expect(storyNpcVisible(prior,20)).toBe(true);
      expect(storyNpcVisible(prior,100)).toBe(false);
      for(const bad of [NaN,Infinity,-1]) expect(storyNpcVisible(prior,bad)).toBe(false);
    }
    expect(storyNpcVisible(false,20)).toBe(true);
  });
  it('keeps state independent for different actors', () => {
    expect(storyNpcVisible(true,80)).toBe(true);
    expect(storyNpcVisible(false,80)).toBe(false);
  });
});
