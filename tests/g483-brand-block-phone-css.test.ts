/**
 * G483: phone brand block tight beside vitals.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G483 brand-block phone CSS', () => {
  it('ships a ≤420px rule for .brand-block', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.brand-block\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.brand-block\s*\{[^}]*max-width:\s*min\(46vw/,
    );
  });
});
