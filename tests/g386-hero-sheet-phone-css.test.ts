/**
 * G386: phone hero editor full-width sheet.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G386 hero-sheet phone CSS', () => {
  it('ships a ≤420px rule for .panel[data-hero="1"] full width', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.panel\[data-hero="1"\]\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.panel\[data-hero="1"\]\s*\{[^}]*width:\s*min\(100vw/,
    );
  });
});
