/**
 * G577: phone away return CTA compact.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G577 away-ok phone CSS', () => {
  it('ships a ≤420px rule for .away-ok', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.away-ok\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.away-ok\s*\{[^}]*min-height:\s*48px/,
    );
  });
});
