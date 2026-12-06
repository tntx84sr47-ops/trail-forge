/**
 * G435: phone vitals readable.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G435 vitals phone CSS', () => {
  it('ships a ≤420px rule for .vitals / .bar', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.vitals\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.bar\s*\{[^}]*height:\s*13px/,
    );
  });
});
