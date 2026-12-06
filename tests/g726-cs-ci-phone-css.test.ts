/**
 * G726: phone craft cost icon denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G726 cs-ci phone CSS', () => {
  it('ships a ≤420px rule for .craft-sheet .cs-ci', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.craft-sheet \.cs-ci\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.craft-sheet \.cs-ci\s*\{[^}]*font-size:\s*14px/,
    );
  });
});
