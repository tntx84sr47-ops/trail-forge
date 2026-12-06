/**
 * G534: phone panel foot / close thumb-safe.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G534 pn-foot phone CSS', () => {
  it('ships a ≤420px rule for .pn-foot', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.pn-foot\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.pn-foot\s+button\s*\{[^}]*min-width:\s*88px/,
    );
  });
});
