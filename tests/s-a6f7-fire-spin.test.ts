/* S-a6f7513 — the Fire orb's ring shows the sling spin power after the short draw (pale gold, warm white in the
   perfect window); reload / draw keep priority; nothing when the sling is not spinning. */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { spinArc, SPIN_COLOR, SPIN_PERFECT } from '../client/src/combat/fire-ring.ts';

describe('S-a6f7513 sling spin on the Fire ring', () => {
  it('maps the spin charge to the arc', () => {
    expect(spinArc(null)).toBeNull();
    expect(spinArc({ spinning: false, p: 0.8, perfect: false })).toBeNull();
    expect(spinArc({ spinning: true, p: 0.5, perfect: false })).toEqual({ f: 0.5, color: SPIN_COLOR });
    expect(spinArc({ spinning: true, p: 1.4, perfect: true })).toEqual({ f: 1, color: SPIN_PERFECT });
    expect(spinArc({ spinning: true, p: 0, perfect: false })!.f).toBeGreaterThan(0); // a sliver shows it started
  });

  it('reload and draw keep priority; boss-render passes the live sling stats', () => {
    const src = readFileSync('client/src/combat/fire-ring.ts', 'utf8');
    expect(src).toMatch(/g\.reload < 1 \|\| drawing \? null : spinArc\(spin\)/);
    expect(readFileSync('client/src/combat/boss-render.ts', 'utf8')).toMatch(/this\.fireRing\.update\(state, slingStats\)/);
  });
});
