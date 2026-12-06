/**
 * G425: phone stick thumb size.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G425 stick phone CSS', () => {
  it('ships a ≤420px rule for .stick / .knob', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.stick\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.stick\s*\{[^}]*width:\s*112px/,
    );
  });
});
