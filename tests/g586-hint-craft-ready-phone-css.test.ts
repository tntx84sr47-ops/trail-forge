/**
 * G586: phone ready craft hint pops more.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G586 hint-craft.ready phone CSS', () => {
  it('ships a ≤420px rule for .hint-craft.ready', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.hint-craft\.ready\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.hint-craft\.ready\s*\{[^}]*outline-width:\s*2px/,
    );
  });
});
