/**
 * G543: phone craft hint miss/ok readable.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G543 hint-miss phone CSS', () => {
  it('ships a ≤420px rule for .hint-miss', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.hint-miss\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.hint-miss\s*\{[^}]*font-size:\s*11px/,
    );
  });
});
