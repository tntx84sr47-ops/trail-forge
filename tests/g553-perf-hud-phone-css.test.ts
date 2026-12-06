/**
 * G553: phone perf hud compact.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G553 perf-hud phone CSS', () => {
  it('ships a ≤420px rule for .perf-hud', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.perf-hud\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.perf-hud\s*\{[^}]*font-size:\s*10px/,
    );
  });
});
