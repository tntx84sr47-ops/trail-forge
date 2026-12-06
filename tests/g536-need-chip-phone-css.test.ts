/**
 * G536: phone craft need chips readable.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G536 need-chip phone CSS', () => {
  it('ships a ≤420px rule for .need-miss', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.need-miss/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.need-miss,\s*\.need-ok\s*\{[^}]*font-size:\s*12px/,
    );
  });
});
