import { describe, it, expect } from 'vitest';
import { dockTopFor } from '../client/src/ui/dock-offset.ts';

describe('dock offset (LEAD S-cf11b80)', () => {
  it('sits 6 px under the lowest visible edge of the left HUD stack', () => {
    expect(dockTopFor([{ bottom: 110, height: 76 }, { bottom: 145, height: 27 }])).toBe(151);
    expect(dockTopFor([{ bottom: 72, height: 40 }, { bottom: 0, height: 0 }])).toBe(78);
  });
  it('falls back to the stylesheet (0) when nothing shows or the numbers are bad', () => {
    expect(dockTopFor([])).toBe(0);
    expect(dockTopFor([{ bottom: 0, height: 0 }, { bottom: NaN, height: 20 }])).toBe(0);
  });
});
