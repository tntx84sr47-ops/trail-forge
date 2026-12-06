/**
 * G378: phone media query for travel rows.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G378 travel-row phone CSS', () => {
  it('ships a ≤420px rule for .travel-row', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.travel-row\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.travel-row\s*\{[^}]*min-height:\s*48px/,
    );
  });
});
