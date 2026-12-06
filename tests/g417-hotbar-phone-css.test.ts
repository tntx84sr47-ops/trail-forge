/**
 * G417: phone hotbar thumb reach.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G417 hotbar phone CSS', () => {
  it('ships a ≤420px rule for .hotbar / .hb', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.hotbar\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.hb\s*\{[^}]*width:\s*46px/,
    );
  });
});
