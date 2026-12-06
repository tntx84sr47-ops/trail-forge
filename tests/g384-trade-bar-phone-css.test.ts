/**
 * G384: phone trade bar wraps for thumbs.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G384 trade-bar phone CSS', () => {
  it('ships a ≤420px rule for .trade-bar', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.trade-bar\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.trade-bar\s*\{[^}]*flex-wrap:\s*wrap/,
    );
  });
});
