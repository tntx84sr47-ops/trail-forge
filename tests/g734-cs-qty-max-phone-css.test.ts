/**
 * G734: phone craft qty max denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G734 cs-qty max phone CSS', () => {
  it('ships a ≤420px rule for .cs-qty button[data-q="max"]', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)[\s\S]*\.craft-sheet \.cs-qty button\[data-q="max"\]\s*\{/,
    );
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.craft-sheet \.cs-qty button\[data-q="max"\]\s*\{[^}]*font-size:\s*11px/,
    );
  });
});
