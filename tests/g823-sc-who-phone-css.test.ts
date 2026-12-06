/**
 * G823: phone story who denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G823 sc-who phone CSS', () => {
  it('ships a ≤420px rule for .sc-who', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.sc-who\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.sc-who\s*\{[^}]*font-size:\s*12px/,
    );
  });
});
