/**
 * G457: phone edge tags clear safe insets.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G457 edge-tag phone CSS', () => {
  it('ships a ≤420px rule for .edge-tag', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.edge-tag\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.edge-tag\s*\{[^}]*font-size:\s*12px/,
    );
  });
});
