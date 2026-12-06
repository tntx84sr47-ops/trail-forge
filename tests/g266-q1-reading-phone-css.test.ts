/**
 * G266: phone media query for the quest reading pill.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G266 q1-reading phone CSS', () => {
  it('ships a ≤420px rule for .q1-reading', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.q1-reading\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.q1-reading\s*\{[^}]*font-size:\s*13px/,
    );
  });
});
