import { describe, it, expect } from 'vitest';
import { DEFAULT_MIX, parseMix, clampVolume } from '../client/src/audio/mix.ts';
import {
  MIX_PRESETS,
  mixPreset,
  normalizeMix,
  matchMixPreset,
} from '../client/src/audio/mix-presets.ts';

describe('G171 audio mix panel', () => {
  it('exposes Master/Music/World/SFX buses via presets', () => {
    expect(MIX_PRESETS.map((p) => p.id)).toEqual(['balanced', 'story', 'explore', 'combat']);
    const bal = mixPreset('balanced');
    expect(bal.music).toBeCloseTo(DEFAULT_MIX.music, 5);
    expect(bal.ambience).toBeCloseTo(DEFAULT_MIX.ambience, 5); // World
    expect(bal.effects).toBeCloseTo(DEFAULT_MIX.effects, 5); // SFX
  });

  it('story raises music, explore raises world, combat raises SFX', () => {
    const story = mixPreset('story');
    const explore = mixPreset('explore');
    const combat = mixPreset('combat');
    expect(story.music).toBeGreaterThan(explore.music);
    expect(explore.ambience).toBeGreaterThan(story.ambience);
    expect(combat.effects).toBeGreaterThan(story.effects);
  });

  it('normalizes and matches presets', () => {
    expect(clampVolume(2, 0.5)).toBe(1);
    expect(clampVolume(-1, 0.5)).toBe(0);
    const n = normalizeMix({ effects: 2, music: -1, ambience: 0.5 });
    expect(n.effects).toBe(1);
    expect(n.music).toBe(0);
    expect(n.ambience).toBe(0.5);
    expect(matchMixPreset(mixPreset('explore'))).toBe('explore');
    expect(matchMixPreset({ effects: 0.5, music: 0.5, ambience: 0.5 })).toBeNull();
    expect(parseMix(JSON.stringify(mixPreset('combat'))).effects).toBe(1);
  });
});
