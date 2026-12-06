/**
 * G634: phone hint key label contrast.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G634 hint-k phone CSS', () => {
  it('ships a ≤420px rule for .hint-k', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.hint-k\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.hint-k\s*\{[^}]*opacity:\s*\.85/,
    );
  });
});
