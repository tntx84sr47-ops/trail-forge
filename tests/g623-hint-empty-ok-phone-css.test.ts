/**
 * G623: phone craft hint empty/ok contrast.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G623 hint-empty/ok phone CSS', () => {
  it('ships a ≤420px rule for .hint-empty and .hint-ok', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.hint-empty\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.hint-empty\s*\{[^}]*opacity:\s*\.55/,
    );
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.hint-ok\s*\{[^}]*font-weight:\s*700/,
    );
  });
});
