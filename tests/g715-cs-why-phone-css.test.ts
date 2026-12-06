/**
 * G715: phone craft blocked why denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G715 cs-why phone CSS', () => {
  it('ships a ≤420px rule for .craft-sheet .cs-why', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.craft-sheet \.cs-why\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.craft-sheet \.cs-why\s*\{[^}]*font-size:\s*11px/,
    );
  });
});
