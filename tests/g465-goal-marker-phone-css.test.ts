/**
 * G465: phone goal marker compact.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G465 goal-marker phone CSS', () => {
  it('ships a ≤420px rule for .goal-marker', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.goal-marker\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.goal-marker\s+\.gm-l\s*\{[^}]*font-size:\s*12px/,
    );
  });
});
