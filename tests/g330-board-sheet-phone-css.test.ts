/**
 * G330: phone media query for the village board sheet.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G330 board sheet phone CSS', () => {
  it('ships a ≤420px rule for .tf-board', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-board\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tf-board\s*\{[^}]*100vw - 8px/,
    );
  });
});
