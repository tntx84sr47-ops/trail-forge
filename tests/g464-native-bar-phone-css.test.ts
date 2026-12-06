/**
 * G464: phone native bar clears brand / vitals.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G464 native-bar phone CSS', () => {
  it('ships a ≤420px rule for .native-bar', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.native-bar\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.native-bar\s*\{[^}]*safe-area-inset-top/,
    );
  });
});
