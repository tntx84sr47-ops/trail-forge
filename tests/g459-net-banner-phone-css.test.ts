/**
 * G459: phone net banner clears notch.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G459 net-banner phone CSS', () => {
  it('ships a ≤420px rule for .net-banner', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.net-banner\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.net-banner\s*\{[^}]*safe-area-inset-top/,
    );
  });
});
