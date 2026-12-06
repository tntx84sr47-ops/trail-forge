/**
 * G824: phone story skip denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G824 sc-skip phone CSS', () => {
  it('ships a ≤420px rule for .sc-skip', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.sc-skip\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.sc-skip\s*\{[^}]*min-height:\s*36px/,
    );
  });
});
