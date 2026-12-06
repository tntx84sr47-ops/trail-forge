/**
 * G232: pack-ui sheet Deliver button pulses when haul phase is ready.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G232 pack-ui deliver ready pulse', () => {
  it('wires haulPhase ready into the deliver button', () => {
    const src = readFileSync('client/src/ui/panels/pack-ui.ts', 'utf8');
    expect(src).toMatch(/haulPhase/);
    expect(src).toMatch(/data-haul-ready/);
    expect(src).toMatch(/deliver\$\{ready \? ' ready' : ''\}/);
  });

  it('ships deliver.ready pulse CSS with reduced-motion opt-out', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/\.tf-pack-go\.deliver\.ready/);
    expect(css).toMatch(/tf-pack-ready-pulse/);
    expect(css).toMatch(
      /prefers-reduced-motion:\s*reduce[\s\S]*\.tf-pack-go\.deliver\.ready/,
    );
  });
});
