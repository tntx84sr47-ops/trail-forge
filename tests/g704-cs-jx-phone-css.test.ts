/**
 * G704: phone craft job cancel denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G704 cs-jx phone CSS', () => {
  it('ships a ≤420px rule for .craft-sheet .cs-jx', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.craft-sheet \.cs-jx\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.craft-sheet \.cs-jx\s*\{[^}]*min-height:\s*32px/,
    );
  });
});
