/**
 * G624: phone level number denser beside vitals.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G624 lvl-row phone CSS', () => {
  it('ships a ≤420px rule for .lvl-row b', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.lvl-row b\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.lvl-row b\s*\{[^}]*font-size:\s*13px/,
    );
  });
});
