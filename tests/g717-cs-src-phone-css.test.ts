/**
 * G717: phone craft cost source denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G717 cs-src phone CSS', () => {
  it('ships a ≤420px rule for .craft-sheet .cs-src', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.craft-sheet \.cs-src\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.craft-sheet \.cs-src\s*\{[^}]*font-size:\s*10px/,
    );
  });
});
