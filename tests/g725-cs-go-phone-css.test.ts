/**
 * G725: phone craft cost go denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G725 cs-go phone CSS', () => {
  it('ships a ≤420px rule for .craft-sheet .cs-go', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.craft-sheet \.cs-go\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.craft-sheet \.cs-go\s*\{[^}]*font-size:\s*11px/,
    );
  });
});
