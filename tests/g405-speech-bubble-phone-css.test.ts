/**
 * G405: phone speech bubble compact.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G405 speech-bubble phone CSS', () => {
  it('ships a ≤420px rule for .speech-bubble', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.speech-bubble\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.speech-bubble\s*\{[^}]*font-size:\s*12px/,
    );
  });
});
