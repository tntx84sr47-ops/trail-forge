/**
 * G674: phone craft cost rows denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G674 cs-costs phone CSS', () => {
  it('ships a ≤420px rule for .craft-sheet .cs-costs li', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.craft-sheet \.cs-costs li\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.craft-sheet \.cs-costs li\s*\{[^}]*font-size:\s*11px/,
    );
  });
});
