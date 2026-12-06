/**
 * G406: phone toast clears brand / vitals.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G406 toast phone CSS', () => {
  it('ships a ≤420px rule for .toast safe top', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.toast\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.toast\s*\{[^}]*safe-area-inset-top/,
    );
  });
});
