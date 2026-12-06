/**
 * G385: phone level banner compact.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G385 level-banner phone CSS', () => {
  it('ships a ≤420px rule for .level-banner', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.level-banner\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.level-banner\s*\{[^}]*font-size:\s*14px/,
    );
  });
});
