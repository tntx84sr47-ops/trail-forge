import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  FAUNA_FLEE_M,
  FLUSH_M,
  LIFE_EXTRA,
  batFlockAmount,
  birdFlockAmount,
  distantFaunaAmount,
  fishJumpRate,
  insectAmount,
  lifeEnabled,
} from '../client/src/render/phone-life-model.ts';

describe('GX-LIFE curves', () => {
  it('stays off on Low, software, and ?life=0', () => {
    expect(lifeEnabled('low', false, '')).toBe(false);
    expect(lifeEnabled('high', true, '')).toBe(false);
    expect(lifeEnabled('high', false, '?life=0')).toBe(false);
    expect(lifeEnabled('high', false, '')).toBe(true);
    expect(birdFlockAmount(0.5, 'clear', false)).toBe(0);
  });

  it('birds by day, bats by night, hide in rain', () => {
    expect(birdFlockAmount(0.5, 'clear', true)).toBeGreaterThan(0.5);
    expect(birdFlockAmount(0.5, 'storm', true)).toBe(0);
    expect(birdFlockAmount(0.05, 'clear', true)).toBe(0);
    expect(batFlockAmount(0.05, 'clear', true)).toBeGreaterThan(0.5);
    expect(batFlockAmount(0.5, 'clear', true)).toBe(0);
    expect(FLUSH_M).toBeGreaterThan(5);
  });

  it('insects day-only, fish near water, distant fauna flee radius', () => {
    expect(insectAmount(0.5, 'clear', true)).toBeGreaterThan(0.4);
    expect(insectAmount(0.05, 'clear', true)).toBe(0);
    expect(insectAmount(0.5, 'rain', true)).toBe(0);
    expect(fishJumpRate(0.5, 'clear', true, true)).toBeGreaterThan(0.05);
    expect(fishJumpRate(0.5, 'clear', false, true)).toBe(0);
    expect(distantFaunaAmount(0.5, 'clear', true)).toBeGreaterThan(0.4);
    expect(distantFaunaAmount(0.5, 'rain', true)).toBe(0);
    expect(FAUNA_FLEE_M).toBeGreaterThan(15);
    expect(LIFE_EXTRA.draws).toBe(3);
  });
});

describe('GX-LIFE wiring', () => {
  const life = readFileSync('client/src/render/phone-life.ts', 'utf8');
  const model = readFileSync('client/src/render/phone-life-model.ts', 'utf8');
  const sky = readFileSync('client/src/render/sky.ts', 'utf8');
  const main = readFileSync('client/src/main.ts', 'utf8');
  const forest = readFileSync('client/src/render/gfx/forest-air.ts', 'utf8');
  const npc = readFileSync('client/src/actors/npc-life.ts', 'utf8');

  it('hooks from sky.update, zero new main.ts lines', () => {
    expect(sky).toContain('syncPhoneLife');
    expect(main).not.toContain('GROK:life');
    expect(main).not.toContain('syncPhoneLife');
    expect(model).toContain('life=0');
  });

  it('owns ambient flocks, does not touch forest-air or NPC life', () => {
    expect(life).toContain('tf-life-birds');
    expect(life).toContain('tf-life-insects');
    expect(life).toContain('tf-life-fauna');
    expect(life).toContain('tf-life-fish-ring');
    expect(forest).not.toContain('tf-life-');
    expect(npc).not.toContain('tf-life-');
    expect(life).toContain('animal-bird');
    expect(life).toContain('splash');
  });
});
