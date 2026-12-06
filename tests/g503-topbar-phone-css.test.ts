/**
 * G503: phone topbar gap/padding for notch.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G503 topbar phone CSS', () => {
  it('ships a ≤420px rule for .topbar.slim', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.topbar\.slim\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.topbar\.slim\s*\{[^}]*gap:\s*8px/,
    );
  });
});
