/**
 * H16: carry support-shelf adduct ceiling ±139 — do not retune past this.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('H16 carry adduct lock', () => {
  it('authors CARRY_ADDUCT_DEG = 139 and uses it for L/R upperarm', () => {
    const src = readFileSync('scripts/hero/h12_author_carry.py', 'utf8');
    expect(src).toMatch(/CARRY_ADDUCT_DEG\s*=\s*139(?:\.0)?/);
    expect(src).toMatch(/-CARRY_ADDUCT_DEG/);
    expect(src).toMatch(/CARRY_UA_X,\s*CARRY_ADDUCT_DEG/);
    expect(src).toMatch(/CARRY_UA_X,\s*-CARRY_ADDUCT_DEG/);
    expect(src).not.toMatch(/\(-42,\s*-139\.0/);
    // UA_X is frozen with adduct; LA / SPINE01 stay free under the ±139 ceiling
    expect(src).toMatch(/CARRY_UA_X\s*=\s*-42(?:\.0)?/);
    expect(src).toMatch(/CARRY_LA_DEG\s*=\s*\d/);
    expect(src).toMatch(/CARRY_SPINE01_X\s*=\s*\d/);
  });
});
