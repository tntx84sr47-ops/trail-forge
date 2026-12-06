/**
 * G504: phone look pad shares width with stick zone.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G504 look-pad phone CSS', () => {
  it('ships a ≤420px rule for .look-pad', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.look-pad\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.look-pad\s*\{[^}]*left:\s*42%/,
    );
  });
});
