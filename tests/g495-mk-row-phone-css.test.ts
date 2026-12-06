/**
 * G495: phone market rows taller.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G495 mk-row phone CSS', () => {
  it('ships a ≤420px rule for .mk-row', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.mk-row\s*,\s*\.mk-card\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.mk-row\s*,\s*\.mk-card\s*\{[^}]*min-height:\s*56px/,
    );
  });
});
