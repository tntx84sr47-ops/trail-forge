/**
 * G486: phone gather hold hint compact.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G486 gather-hold phone CSS', () => {
  it('ships a ≤420px rule for .gather-hold', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.gather-hold\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.gather-hold\s*\{[^}]*font-size:\s*10px/,
    );
  });
});
