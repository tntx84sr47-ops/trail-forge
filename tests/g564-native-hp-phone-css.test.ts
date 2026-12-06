/**
 * G564: phone native HP bar thicker.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G564 native-hp phone CSS', () => {
  it('ships a ≤420px rule for .native-hp', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.native-hp\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.native-hp\s*\{[^}]*height:\s*9px/,
    );
  });
});
