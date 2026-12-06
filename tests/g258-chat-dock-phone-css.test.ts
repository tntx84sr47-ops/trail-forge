/**
 * G258: phone media query for the chat peek dock.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G258 chat-dock phone CSS', () => {
  it('ships a ≤420px rule for .tf-chat-dock', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-chat-dock\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tf-chat-dock\s*\{[^}]*font-size:\s*10px/,
    );
  });
});
