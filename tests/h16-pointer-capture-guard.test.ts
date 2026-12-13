/**
 * H16: Error toast was fired by setPointerCapture InvalidStateError under CDP/synthetic clicks.
 * lookPad / stick / orbs / combat buttons must guard capture like craft-map and mount-prompt.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('H16 pointer-capture guards', () => {
  it('wraps HUD setPointerCapture sites in try/catch', () => {
    const hud = readFileSync('client/src/ui/hud.ts', 'utf8');
    const unguarded = [
      ...hud.matchAll(/(\w+)\.setPointerCapture\(e\.pointerId\);/g),
    ].filter((m) => {
      const i = m.index ?? 0;
      const before = hud.slice(Math.max(0, i - 80), i);
      return !before.includes('try');
    });
    expect(unguarded.map((m) => m[0])).toEqual([]);
  });

  it('stashes __tfLastError from window.onerror', () => {
    const main = readFileSync('client/src/main.ts', 'utf8');
    expect(main).toMatch(/__tfLastError/);
    expect(main).toMatch(/window\.onerror\s*=/);
  });
});
