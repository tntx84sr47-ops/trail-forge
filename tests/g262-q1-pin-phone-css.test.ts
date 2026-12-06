/**
 * G262: phone media query for the quest pin (same gutter fix as pack-pin).
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G262 q1-pin phone CSS', () => {
  it('ships a ≤420px rule that replaces the desktop gutter width', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.q1-pin\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.q1-pin\s*\{[^}]*100vw - 24px/,
    );
  });
});
