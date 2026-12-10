// S-1bf426b: the blowpipe / net reload keeps the amber fill and ends with the crossbow's warm-white flash (no click).
import { describe, it, expect } from 'vitest';
import { CrossbowSpan, FLASH_S, READY_FLASH_TOOLS, readyFlashStats, SPAN_READY, spanStats, WAIT_COLOR } from '../client/src/combat/crossbow-span.ts';
import rangedJson from '../data/ranged.json';

describe('S-1bf426b reload-ready flash for the blowpipe and the net', () => {
  it('only the long no-draw reloads get it (not the sling / bow, which have their own spin / draw ring)', () => {
    expect([...READY_FLASH_TOOLS].sort()).toEqual(['dart_rifle', 'net_gun']);
    const w = (rangedJson as { weapons: Record<string, { reload: number; draw: number }> }).weapons;
    for (const t of READY_FLASH_TOOLS) expect(w[t]!.reload).toBeGreaterThanOrEqual(1.2);
  });

  it('amber while reloading, warm white for FLASH_S at the end; its own stats, the crossbow ones untouched', () => {
    const s = new CrossbowSpan(WAIT_COLOR, readyFlashStats);
    const f0 = readyFlashStats.flashes;
    const x0 = spanStats.flashes;
    expect(s.tick(true, 0.5, 1)).toEqual({ f: 0.5, color: WAIT_COLOR });
    expect(s.tick(true, 1, 2)).toEqual({ f: 1, color: SPAN_READY });
    expect(s.tick(true, 1, 2 + FLASH_S + 0.01)).toBeNull();
    expect(readyFlashStats.flashes).toBe(f0 + 1);
    expect(spanStats.flashes).toBe(x0);
  });
});
