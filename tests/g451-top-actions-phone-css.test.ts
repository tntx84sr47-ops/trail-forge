/**
 * G451: phone top actions tappable.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G451 top-actions phone CSS', () => {
  it('ships a ≤420px rule for .top-actions / .icon-btn', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.top-actions\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.icon-btn\s*\{[^}]*min-height:\s*44px/,
    );
  });
});
