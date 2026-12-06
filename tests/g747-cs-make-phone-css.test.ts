/**
 * G747: phone craft make CTA denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G747 cs-make phone CSS', () => {
  it('ships a ≤420px rule for .craft-sheet .cs-make', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.craft-sheet \.cs-make\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.craft-sheet \.cs-make\s*\{[^}]*min-height:\s*44px/,
    );
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.craft-sheet \.cs-make\s*\{[^}]*font-size:\s*15px/,
    );
  });
});
