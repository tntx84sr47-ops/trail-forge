/**
 * G493: phone report/chat/a11y/phrases thumb-friendly.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G493 menu chrome phone CSS', () => {
  it('ships a ≤420px rule for .phrases button / .chat-log', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.chat-log\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.phrases\s+button[\s\S]*?min-height:\s*44px/,
    );
  });
});
