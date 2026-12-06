/**
 * G555: phone stick ring contrast.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G555 stick-ring phone CSS', () => {
  it('ships a ≤420px rule for .stick-ring', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.stick-ring\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.stick-ring\s*\{[^}]*border-color:\s*rgba\(255,255,255,\.36\)/,
    );
  });
});
