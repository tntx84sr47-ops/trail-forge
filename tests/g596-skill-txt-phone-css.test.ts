/**
 * G596: phone skill text denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G596 skill-txt phone CSS', () => {
  it('ships a ≤420px rule for .skill-txt', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.skill-txt\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.skill-txt\s+b\s*\{[^}]*font-size:\s*calc\(16px/,
    );
  });
});
