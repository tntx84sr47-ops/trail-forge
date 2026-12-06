/**
 * G607: phone craft queue stack denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G607 craft-queue phone CSS', () => {
  it('ships a ≤420px rule for .craft-queue', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.craft-queue\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.craft-queue\s*\{[^}]*gap:\s*3px/,
    );
  });
});
