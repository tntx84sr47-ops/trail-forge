/**
 * G477: phone quest pin arrow/text legible.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G477 q1-pin text phone CSS', () => {
  it('ships ≤420px rules for .q1-pin-arrow / .q1-pin-text', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.q1-pin-arrow\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)[\s\S]*\.q1-pin-text\s*\{[^}]*font-size:\s*12px/,
    );
  });
});
