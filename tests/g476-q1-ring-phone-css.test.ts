/**
 * G476: phone quest ring readable.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G476 q1-ring phone CSS', () => {
  it('ships a ≤420px rule for .q1-ring', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.q1-ring\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.q1-ring\s*\{[^}]*border-width:\s*3px/,
    );
  });
});
