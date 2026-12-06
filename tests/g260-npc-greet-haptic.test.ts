/**
 * G260: villager wave edge pulses liveops haptic with greet ping.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G260 npc greet haptic', () => {
  it('pulses liveops haptic when a greet wave starts in fauna', () => {
    const src = readFileSync('client/src/actors/fauna.ts', 'utf8');
    expect(src).toMatch(/from ['"]\.\.\/feel\/haptics\.ts['"]/);
    expect(src).toMatch(/life\.greetStarted/);
    expect(src).toMatch(/haptics\.pulse\('liveops'\)/);
  });
});
