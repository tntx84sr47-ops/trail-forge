/**
 * G415: phone child hint clears hotbar / orbs.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G415 child-hint phone CSS', () => {
  it('ships a ≤420px rule for .child-hint', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.child-hint\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.child-hint\s*\{[^}]*safe-area-inset-bottom/,
    );
  });
});
