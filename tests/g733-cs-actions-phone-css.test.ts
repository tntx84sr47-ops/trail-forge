/**
 * G733: phone craft action row denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G733 cs-actions phone CSS', () => {
  it('ships a ≤420px rule for .craft-sheet .cs-actions', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.craft-sheet \.cs-actions\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.craft-sheet \.cs-actions\s*\{[^}]*gap:\s*4px/,
    );
  });
});
