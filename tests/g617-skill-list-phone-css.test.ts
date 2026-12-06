/**
 * G617: phone skill list gap tighter.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G617 skill-list phone CSS', () => {
  it('ships a ≤420px rule for .skill-list', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.skill-list\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.skill-list\s*\{[^}]*gap:\s*6px/,
    );
  });
});
