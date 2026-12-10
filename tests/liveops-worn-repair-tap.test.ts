/* ==== LIVEOPS ==== S-d5c927f: in Family a tap on a worn slot with a broken piece opens Repair with it selected
   (repair-panel's 's:<slot>' key); everywhere else the tap keeps doing what it did. e2e: liveops-worn-repair-tap.spec.ts */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { WORN_SLOT, wornRepairKey } from '../client/src/ui/hotbar-broken';

describe('S-d5c927f: kid tap on a broken worn slot', () => {
  it('Family + broken → the worn-gear repair key of that slot (doll or gear strip)', () => {
    expect(wornRepairKey({ gear: 'body', broken: true }, true)).toBe('s:body');
    expect(wornRepairKey({ slot: 'bag', broken: true }, true)).toBe('s:bag');
  });
  it('not Family, not broken, or no slot → null (the old tap)', () => {
    expect(wornRepairKey({ gear: 'body', broken: true }, false)).toBeNull();
    expect(wornRepairKey({ gear: 'body', broken: false }, true)).toBeNull();
    expect(wornRepairKey({ broken: true }, true)).toBeNull();
  });
  it("the key matches repair-panel's worn rows, and the selector matches both worn-slot renderers", () => {
    expect(readFileSync('client/src/ui/panels/repair-panel.ts', 'utf8')).toContain("key: 's:' + slot");
    expect(WORN_SLOT).toContain('.gear-slot[data-gear]');
    expect(WORN_SLOT).toContain('.tf-gear-slot[data-slot]');
    expect(readFileSync('client/src/ui/hud.ts', 'utf8')).toContain('class="gear-slot ');
    expect(readFileSync('client/src/ui/panels/gear-strip.ts', 'utf8')).toContain('class="tf-gear-slot ');
  });
});
