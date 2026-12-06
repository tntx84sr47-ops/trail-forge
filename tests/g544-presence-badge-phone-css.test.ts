/**
 * G544: phone presence badge readable.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G544 presence-badge phone CSS', () => {
  it('ships a ≤420px rule for .presence-badge', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.presence-badge\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.presence-badge\s*\{[^}]*font-size:\s*13px/,
    );
  });
});
