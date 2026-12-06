/**
 * G788: phone family row denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G788 tf-family-row phone CSS', () => {
  it('ships a ≤420px rule for .tf-family-row', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-family-row\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tf-family-row\s*\{[^}]*gap:\s*4px/,
    );
  });
});
