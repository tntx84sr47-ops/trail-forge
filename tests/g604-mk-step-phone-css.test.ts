/**
 * G604: phone market step / select thumb-safe.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G604 mk-step phone CSS', () => {
  it('ships a ≤420px rule for .mk-step', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.mk-step\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.mk-sel\s+select\s*\{[^}]*font-size:\s*13px/,
    );
  });
});
