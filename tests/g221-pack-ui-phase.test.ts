/**
 * G221: pack-ui wires packDestGuide phase onto chip/pin CSS + dataset.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G221 pack-ui approach phase', () => {
  it('imports packDestGuide and toggles near/ready classes', () => {
    const src = readFileSync('client/src/ui/panels/pack-ui.ts', 'utf8');
    expect(src).toMatch(/packDestGuide/);
    expect(src).toMatch(/classList\.toggle\('near'/);
    expect(src).toMatch(/classList\.toggle\('ready'/);
    expect(src).toMatch(/dataset\.phase/);
    expect(src).toMatch(/Deliver pack!/);
  });

  it('ships near/ready styles for pack chip, pin, and ring', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/\.tf-pack-chip\.ready/);
    expect(css).toMatch(/\.tf-pack-pin\.near/);
    expect(css).toMatch(/\.tf-pack-ring\.ready/);
  });
});
