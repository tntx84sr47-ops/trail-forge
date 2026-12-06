/**
 * G382: phone dialog close button stays tappable.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G382 dlg-x phone CSS', () => {
  it('ships a short/phone rule enlarging .dlg-x', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(
      /@media \(max-width:\s*420px\),\s*\(max-height:\s*500px\)[\s\S]*\.dialog-sheet \.dlg-x\s*\{/,
    );
    expect(css).toMatch(
      /\.dialog-sheet \.dlg-x\s*\{[^}]*min-height:\s*48px/,
    );
  });
});
