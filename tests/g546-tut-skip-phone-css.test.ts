/**
 * G546: phone tutorial skip thumb-tall.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G546 tut-skip phone CSS', () => {
  it('ships a ≤420px rule for .tut-skip', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tut-skip\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tut-skip\s*\{[^}]*min-height:\s*36px/,
    );
  });
});
