/**
 * G647: phone craft make/goal/map glyphs denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G647 cs-make .gi phone CSS', () => {
  it('ships a ≤420px rule for .cs-make/.cs-goal/.cs-map .gi', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)[\s\S]*\.cs-make \.gi,\s*\.cs-goal \.gi,\s*\.cs-map \.gi\s*\{/,
    );
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.cs-make \.gi,\s*\.cs-goal \.gi,\s*\.cs-map \.gi\s*\{[^}]*width:\s*20px/,
    );
  });
});
