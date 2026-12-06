/**
 * G817: phone story card text denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G817 sc-text phone CSS', () => {
  it('ships a ≤420px rule for .sc-text', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.sc-text\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.sc-text\s*\{[^}]*font-size:\s*15px/,
    );
  });
});
