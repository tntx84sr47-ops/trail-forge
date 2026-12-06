/**
 * G616: phone travel list denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G616 travel-list phone CSS', () => {
  it('ships a ≤420px rule for .travel-list', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.travel-list\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.travel-list\s*\{[^}]*gap:\s*6px/,
    );
  });
});
