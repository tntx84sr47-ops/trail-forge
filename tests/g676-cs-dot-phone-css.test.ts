/**
 * G676: phone craft tab ready-dot denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G676 cs-dot phone CSS', () => {
  it('ships a ≤420px rule for .craft-sheet .cs-dot', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.craft-sheet \.cs-dot\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.craft-sheet \.cs-dot\s*\{[^}]*font-size:\s*10px/,
    );
  });
});
