import { describe, expect, it } from 'vitest';
import { ambiencePlan } from '../shared/audio-plan.ts';
import { soundGain, SOUNDS } from '../client/src/audio/bank.ts';
import { phrasePlan, LEVEL } from '../client/src/audio/music.ts';
import { DEFAULT_MIX } from '../client/src/audio/mix.ts';

describe('G160 audio presence', () => {
  it('beds are loud enough to read as a world', () => {
    const day = ambiencePlan('moontrail', 'clear', 0.5, 'dry', false);
    expect(day.beds.wind).toBeGreaterThanOrEqual(0.4);
    expect(day.beds.birds).toBeGreaterThanOrEqual(0.45);
    const storm = ambiencePlan('moontrail', 'storm', 0.5, 'dry', true);
    expect(storm.beds.rain).toBeGreaterThanOrEqual(0.7);
    expect(storm.beds.water).toBeGreaterThanOrEqual(0.5);
  });

  it('music pads and hoof are no longer whisper gains', () => {
    expect(soundGain('music-pad-day')).toBeGreaterThanOrEqual(0.4);
    expect(soundGain('hoof-grass')).toBeGreaterThanOrEqual(0.6);
    expect(soundGain('horse-dash')).toBeGreaterThanOrEqual(0.8);
    expect('horse-dash' in SOUNDS).toBe(true);
  });

  it('phrase silence is short so the score keeps presence', () => {
    for (let i = 0; i < 20; i++) {
      const p = phrasePlan(7, i);
      expect(p.pause).toBeLessThanOrEqual(21);
      expect(p.duration).toBeGreaterThanOrEqual(28);
    }
    expect(LEVEL.day).toBeGreaterThanOrEqual(0.9);
  });

  it('default mix favors world + music', () => {
    expect(DEFAULT_MIX.ambience).toBe(1);
    expect(DEFAULT_MIX.music).toBeGreaterThanOrEqual(0.9);
  });
});
