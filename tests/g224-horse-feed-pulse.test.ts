/**
 * G224: hungry Feed button pulse CSS + Feed! label.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G224 horse feed pulse', () => {
  it('ships feed.warn pulse keyframes and reduced-motion opt-out', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@keyframes\s+tf-horse-feed-pulse/);
    expect(css).toMatch(
      /button\[data-ha="feed"\]\.warn[\s\S]*tf-horse-feed-pulse/,
    );
    expect(css).toMatch(
      /prefers-reduced-motion:\s*reduce[\s\S]*\[data-ha="feed"\]\.warn/,
    );
  });

  it('labels Feed! when hungry and food is available', () => {
    const src = readFileSync('client/src/ui/panels/horse-aa-bar.ts', 'utf8');
    expect(src).toMatch(/Feed!/);
    expect(src).toMatch(/Корми!/);
    expect(src).toMatch(/hungLow && food/);
  });
});
