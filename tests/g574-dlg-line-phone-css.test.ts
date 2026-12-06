/**
 * G574: phone dialog lines / options denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G574 dlg-line phone CSS', () => {
  it('ships a ≤420px rule for .dialog-sheet .dlg-line', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.dialog-sheet\s+\.dlg-line\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.dialog-sheet\s+\.dlg-line\s*\{[^}]*margin:\s*6px 0/,
    );
  });
});
