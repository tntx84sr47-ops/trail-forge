/**
 * G452: phone party menu compact.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G452 party-menu phone CSS', () => {
  it('ships a ≤420px rule for .party-menu', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.party-menu\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.party-menu\s+button\s*\{[^}]*min-height:\s*40px/,
    );
  });
});
