/**
 * G229: market Deliver button pulses when haul phase is ready.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G229 market deliver ready pulse', () => {
  it('wires packDestGuide ready into the deliver button', () => {
    const src = readFileSync('client/src/ui/e1-ui.ts', 'utf8');
    expect(src).toMatch(/packDestGuide/);
    expect(src).toMatch(/data-haul-ready/);
    expect(src).toMatch(/phase === 'ready'/);
    expect(src).toMatch(/class="mk-b big buy\$\{ready \? ' ready' : ''\}"/);
  });

  it('ships deliver-ready pulse CSS with reduced-motion opt-out', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@keyframes\s+mk-deliver-ready/);
    expect(css).toMatch(/\.mk-b\.big\.ready/);
    expect(css).toMatch(
      /prefers-reduced-motion:\s*reduce[\s\S]*\.mk-b\.big\.ready/,
    );
  });
});
