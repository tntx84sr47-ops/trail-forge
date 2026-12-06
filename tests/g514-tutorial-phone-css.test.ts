/**
 * G514: phone tutorial hint compact.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G514 tutorial phone CSS', () => {
  it('ships a ≤420px rule for .tutorial', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tutorial\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tutorial\s*\{[^}]*font-size:\s*12px/,
    );
  });
});
