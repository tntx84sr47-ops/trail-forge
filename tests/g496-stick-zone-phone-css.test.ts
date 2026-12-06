/**
 * G496: phone stick zone clears top chrome.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G496 stick-zone phone CSS', () => {
  it('ships a ≤420px rule for .stick-zone', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.stick-zone\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.stick-zone\s*\{[^}]*safe-area-inset-top/,
    );
  });
});
