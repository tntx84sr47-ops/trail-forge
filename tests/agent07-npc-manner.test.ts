import { describe, expect, it } from 'vitest';
import { npcManner, mannerWalkAllowed } from '../client/src/actors/npc-manner';
import { greetStep, takeGreetStarted, GREET_IN, GREET_OUT, type GreetState } from '../client/src/actors/npc-style';

describe('agent 07 per-resident manners', () => {
  it('is repeatable, diverse and bounded for the existing 10007 seed buckets', () => {
    const unique = new Set<string>();
    for (let i = 0; i < 10007; i++) {
      const seed = i / 10007 * 100;
      const p = npcManner(seed);
      expect(npcManner(seed)).toEqual(p);
      expect(p.talkTempo).toBeGreaterThanOrEqual(.82);
      expect(p.talkTempo).toBeLessThanOrEqual(1.18);
      expect(p.talkAmplitude).toBeGreaterThanOrEqual(.65);
      expect(p.talkAmplitude).toBeLessThanOrEqual(1.10);
      expect(Math.abs(p.sideBias)).toBeLessThanOrEqual(.14);
      expect(p.nodAmplitude).toBeGreaterThanOrEqual(.025);
      expect(p.nodAmplitude).toBeLessThanOrEqual(.05);
      expect(p.walkSwing).toBeGreaterThanOrEqual(.84);
      expect(p.walkSwing).toBeLessThanOrEqual(1.08);
      unique.add(JSON.stringify(p));
    }
    expect(unique.size).toBe(10007);
    expect(npcManner(NaN)).toEqual(npcManner(0));
    expect(npcManner(Infinity)).toEqual(npcManner(0));
  });
  it('permits ordinary adult walk only', () => {
    for (const clip of ['walk', 'run', 'idle', 'talk', 'carry', 'sleep', 'sit', 'fight', 'chop', 'mine', 'hammer', 'harvest']) {
      for (const work of [false, true]) for (const child of [false, true]) for (const elder of [false, true]) {
        expect(mannerWalkAllowed(clip, work, child, elder)).toBe(clip === 'walk' && !work && !child && !elder);
      }
    }
  });
  it('cancels a wave without replaying or emitting a stale start', () => {
    const g: GreetState = { armed: true, t: 0 };
    expect(greetStep(g, GREET_IN - 1, 'idle', .1)).toBeGreaterThan(0);
    expect(takeGreetStarted(g)).toBe(true);
    for (const clip of ['talk', 'walk', 'work', 'carry', 'fight', 'sleep']) {
      expect(greetStep(g, GREET_IN - 1, clip, .1)).toBe(0);
      expect(takeGreetStarted(g)).toBe(false);
    }
    expect(greetStep(g, GREET_IN - 1, 'idle', .1)).toBe(0);
    greetStep(g, GREET_OUT + 1, 'work', .1);
    expect(greetStep(g, GREET_IN - 1, 'work', .1)).toBe(0);
    expect(takeGreetStarted(g)).toBe(false);
    expect(greetStep(g, GREET_IN - 1, 'idle', .1)).toBeGreaterThan(0);
    expect(takeGreetStarted(g)).toBe(true);
  });
});
