/**
 * G685: phone craft qty stepper denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G685 cs-qty phone CSS', () => {
  it('ships a ≤420px rule for .craft-sheet .cs-qty', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.craft-sheet \.cs-qty\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.craft-sheet \.cs-qty button\s*\{[^}]*min-width:\s*36px/,
    );
  });
});
