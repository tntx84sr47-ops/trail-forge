/**
 * G376: phone/short travel panel clears vitals (signpost layout).
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G376 travel panel phone CSS', () => {
  it('ships a short/phone rule that lifts .panel[data-gen="1"] below the top chrome', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\),\s*\(max-height:\s*500px\)/);
    expect(css).toMatch(
      /\.panel\[data-gen="1"\]\s*\{[^}]*safe-area-inset-top/,
    );
  });
});
