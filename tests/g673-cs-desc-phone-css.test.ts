/**
 * G673: phone craft detail description denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G673 cs-desc phone CSS', () => {
  it('ships a ≤420px rule for .craft-sheet .cs-desc', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.craft-sheet \.cs-desc\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.craft-sheet \.cs-desc\s*\{[^}]*font-size:\s*11px/,
    );
  });
});
