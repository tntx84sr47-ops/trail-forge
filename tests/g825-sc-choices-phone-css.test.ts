/**
 * G825: phone story choices denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G825 sc-choices phone CSS', () => {
  it('ships a ≤420px rule for .sc-choices', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.sc-choices\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.sc-choices\s*\{[^}]*gap:\s*6px/,
    );
  });
});
