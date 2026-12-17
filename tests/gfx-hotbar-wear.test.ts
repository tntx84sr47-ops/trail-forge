import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { slotBand, STRIP, hotbarWearOn } from '../client/src/ui/panels/items-hotbar-wear-model';

/** GFX-47 «the hotbar shows tool condition»: bands, colours, the off switch and the single main.ts hook. */
describe('GFX-47 hotbar wear', () => {
  it('bands: clean at half and above, then amber / orange / red, broken at 0', () => {
    expect([null, undefined, 1, 0.5].map(slotBand)).toEqual([0, 0, 0, 0]);
    expect(slotBand(0.49)).toBe(1);
    expect(slotBand(0.25)).toBe(2);
    expect(slotBand(0.1)).toBe(3);
    expect(slotBand(0)).toBe(4);
    expect(STRIP[1]).not.toBe(STRIP[2]);
    expect(STRIP[3]).toBe(STRIP[4]);
  });
  it('?hotbarwear=0 turns it off', () => {
    expect(hotbarWearOn('?hotbarwear=0')).toBe(false);
    expect(hotbarWearOn('')).toBe(true);
  });
  it('main.ts carries exactly 3 marked ITEMS lines for it; hud.ts and icon-atlas.ts are untouched by it', () => {
    const main = readFileSync(join(__dirname, '..', 'client', 'src', 'main.ts'), 'utf8');
    expect(main.split('\n').filter((l) => /HotbarWear|hotbarWear\./.test(l) && /\/\/ ==== ITEMS ==== GFX-47/.test(l)).length).toBe(3);
    for (const f of ['ui/hud.ts', 'ui/icon-atlas.ts']) expect(readFileSync(join(__dirname, '..', 'client', 'src', f), 'utf8')).not.toMatch(/hotbar-wear|HotbarWear/);
  });
});
