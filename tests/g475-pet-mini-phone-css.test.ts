/**
 * G475: phone pet hearts / mini-done.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G475 pet/mini-done phone CSS', () => {
  it('ships a ≤420px rule for .pet-hearts / .mini-done button', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.pet-hearts\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.mini-done\s+button\s*\{[^}]*min-height:\s*48px/,
    );
  });
});
