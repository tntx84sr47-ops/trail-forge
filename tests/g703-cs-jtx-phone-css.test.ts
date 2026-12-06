/**
 * G703: phone craft job text denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G703 cs-jtx phone CSS', () => {
  it('ships a ≤420px rule for .craft-sheet .cs-jtx', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.craft-sheet \.cs-jtx\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.craft-sheet \.cs-jtx\s*\{[^}]*font-size:\s*10px/,
    );
  });
});
