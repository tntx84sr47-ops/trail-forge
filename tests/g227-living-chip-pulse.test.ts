/**
 * G227: living-mount Hungry/Slowed chip pulse CSS.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G227 living chip pulse', () => {
  it('ships live chip pulse keyframes and reduced-motion opt-out', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@keyframes\s+tf-horse-live-pulse/);
    expect(css).toMatch(/\.tf-horse-aa-live\s*\{[^}]*animation:\s*tf-horse-live-pulse/);
    expect(css).toMatch(
      /prefers-reduced-motion:\s*reduce[\s\S]*\.tf-horse-aa-live\s*\{[^}]*animation:\s*none/,
    );
  });
});
