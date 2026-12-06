/**
 * G573: phone village project / log denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G573 v-proj phone CSS', () => {
  it('ships a ≤420px rule for .v-proj', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.v-proj\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.v-log\s*\{[^}]*font-size:\s*11px/,
    );
  });
});
