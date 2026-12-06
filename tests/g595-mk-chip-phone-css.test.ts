/**
 * G595: phone market qty chips thumb-safe.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G595 mk-chip phone CSS', () => {
  it('ships a ≤420px rule for .mk-chip', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.mk-chip\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.mk-chip\s*\{[^}]*min-width:\s*48px/,
    );
  });
});
