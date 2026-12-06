/**
 * G826: phone story next cue denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G826 sc-next phone CSS', () => {
  it('ships a ≤420px rule for .sc-next', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.sc-next\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.sc-next\s*\{[^}]*font-size:\s*12px/,
    );
  });
});
