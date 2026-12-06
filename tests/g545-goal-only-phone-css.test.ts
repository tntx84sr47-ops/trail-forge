/**
 * G545: phone goal-only glyph compact.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G545 goal-only phone CSS', () => {
  it('ships a ≤420px rule for .goal-only', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.goal-only\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.goal-only\s*\{[^}]*font-size:\s*16px/,
    );
  });
});
