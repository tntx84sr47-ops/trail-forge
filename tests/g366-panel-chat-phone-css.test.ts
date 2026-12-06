/**
 * G366: phone media query for panel chat log + album grid.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G366 panel chat phone CSS', () => {
  it('ships a ≤420px rule for .panel .chat-log', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.panel \.chat-log\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.panel \.chat-log\s*\{[^}]*min-height:\s*min\(88px/,
    );
  });
});
