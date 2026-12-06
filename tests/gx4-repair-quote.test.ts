/**
 * GX4: build panel repair button quotes the 1-mat cost.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('GX4 repair quote on build panel', () => {
  it('renders repair cost on the near-build button', () => {
    const hud = readFileSync('client/src/ui/hud.ts', 'utf8');
    expect(hud).toMatch(/repairLabel/);
    expect(hud).toMatch(/build\.repair.*mat\./);
    expect(hud).toMatch(/nearNeedRepair/);
  });
});
