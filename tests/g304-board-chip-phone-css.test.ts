/**
 * G304: phone media query for the village board chip.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G304 board-chip phone CSS', () => {
  it('ships a ≤420px rule for .tf-board-chip', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-board-chip\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tf-board-chip\s*\{[^}]*min-height:\s*40px/,
    );
  });
});
