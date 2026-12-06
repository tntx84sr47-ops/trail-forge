/**
 * G250: npcLife returns look + greetStarted (client tsc clean for G207).
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G250 npcLife result type', () => {
  it('exports NpcLifeResult and early-returns the object shape', () => {
    const src = readFileSync('client/src/actors/npc-life.ts', 'utf8');
    expect(src).toMatch(/export type NpcLifeResult\s*=\s*\{\s*look:\s*number;\s*greetStarted:\s*boolean\s*\}/);
    expect(src).toMatch(/:\s*NpcLifeResult/);
    expect(src).toMatch(/return \{\s*look:\s*0,\s*greetStarted:\s*false\s*\}/);
    expect(src).toMatch(/return \{\s*look:\s*s\.look,\s*greetStarted\s*\}/);
  });

  it('greet pings carry y for spatial SFX Point', () => {
    const fauna = readFileSync('client/src/actors/fauna.ts', 'utf8');
    expect(fauna).toMatch(/greetPings\.push\(\{\s*x:\s*n\.x,\s*y:\s*n\.y,\s*z:\s*n\.z\s*\}\)/);
    expect(fauna).toMatch(/drainGreetPings\(\):\s*\{\s*x:\s*number;\s*y:\s*number;\s*z:\s*number\s*\}/);
  });
});
