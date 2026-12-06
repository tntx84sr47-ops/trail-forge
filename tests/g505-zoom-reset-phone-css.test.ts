/**
 * G505: phone zoom reset clears hotbar.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G505 zoom-reset phone CSS', () => {
  it('ships a ≤420px rule for .zoom-reset', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.zoom-reset\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.zoom-reset\s*\{[^}]*min-height:\s*44px/,
    );
  });
});
