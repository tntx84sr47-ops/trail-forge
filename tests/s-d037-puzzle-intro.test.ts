// S-d037c76: the Mirror Keeper's and the Lost Lights Turtle's name cards are followed by their real rule.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { introHint } from '../client/src/combat/boss-encounter.ts';
import { TURTLE_LIGHTS } from '../shared/combat/boss-lost-lights-turtle.ts';
import { BOSS_DEFS } from '../shared/combat/bosses.ts';

describe('S-d037c76 puzzle boss intro hints', () => {
  it('Mirror Keeper: three mirrors, 2 s each, all three double — matches the mechanic', () => {
    const src = readFileSync('shared/combat/boss-mirror-keeper.ts', 'utf8');
    expect(src).toMatch(/const LIT = 2;/);
    expect(src).toMatch(/ring\(home, 3,/);
    expect(introHint('boss_mirror_keeper', true)).toMatch(/трёх зеркал 2 с.*вдвое/);
    expect(introHint('boss_mirror_keeper', false)).toMatch(/2 s at each of the three mirrors.*twice as fast/);
  });

  it('Turtle: five lights, stand 1 s, bring them close', () => {
    expect(TURTLE_LIGHTS).toBe(5);
    expect(introHint('boss_lost_lights_turtle', true)).toMatch(/пять потерянных огоньков.*1 с.*Черепахе/);
    expect(introHint('boss_lost_lights_turtle', false)).toMatch(/five lost lights.*1 s.*Turtle/);
  });

  it('both are real puzzle bosses with no attacks, so the line says no weapons are needed', () => {
    for (const id of ['boss_mirror_keeper', 'boss_lost_lights_turtle']) {
      expect(BOSS_DEFS[id], id).toBeTruthy();
      expect((BOSS_DEFS[id] as { attacks: unknown[] }).attacks.length).toBe(0);
      expect(introHint(id, true)).toMatch(/^Оружие не нужно/);
      expect(introHint(id, false)).toMatch(/^No weapons needed/);
    }
  });
});
