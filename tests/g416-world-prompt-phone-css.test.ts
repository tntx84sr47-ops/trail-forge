/**
 * G416: phone world prompt compact.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G416 world-prompt phone CSS', () => {
  it('ships a ≤420px rule for .world-prompt / .wp-ring', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.world-prompt\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.wp-ring\s*\{[^}]*width:\s*40px/,
    );
  });
});
