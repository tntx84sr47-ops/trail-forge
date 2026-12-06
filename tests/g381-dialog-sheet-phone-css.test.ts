/**
 * G381: phone/short dialog sheet clears vitals.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G381 dialog sheet phone CSS', () => {
  it('ships a short/phone rule for #panel:has(> .dialog-sheet)', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(
      /@media \(max-width:\s*420px\),\s*\(max-height:\s*500px\)[\s\S]*#panel:has\(>\s*\.dialog-sheet\)\s*\{/,
    );
    expect(css).toMatch(
      /#panel:has\(>\s*\.dialog-sheet\)\s*\{[^}]*safe-area-inset-top/,
    );
  });
});
