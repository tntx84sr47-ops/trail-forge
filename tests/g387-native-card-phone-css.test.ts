/**
 * G387: phone native card compact actions.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G387 native-card phone CSS', () => {
  it('ships a ≤420px rule for .native-card tap targets', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.native-card\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.native-card\s+\.row\s+button\s*\{[^}]*min-height:\s*44px/,
    );
  });
});
