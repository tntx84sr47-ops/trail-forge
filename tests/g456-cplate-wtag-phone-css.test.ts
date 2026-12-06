/**
 * G456: phone character plate / world tag compact.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G456 cplate/wtag phone CSS', () => {
  it('ships a ≤420px rule for .cplate / .wtag', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.cplate\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.wtag\s*\{[^}]*font-size:\s*11px/,
    );
  });
});
