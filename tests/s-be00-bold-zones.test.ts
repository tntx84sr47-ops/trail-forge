// S-be00b74: after the first-fight hint, a one-time line says where to make the danger circles bolder (client/src/combat/bold-zones-tip.ts).
import { describe, it, expect } from 'vitest';
import { BOLD_KEY, BoldZonesTip, boldZonesLine } from '../client/src/combat/bold-zones-tip.ts';
import { ONE_TIME_HINT_KEYS, resetCombatHints } from '../client/src/combat/hint-reset.ts';
import type { GameState } from '../shared/types.ts';

const T: Record<string, string> = { 'menu.parental': 'Family & PIN', 'parental.a11y_contrast': 'contrast' };
const t = (k: string) => T[k] ?? k;
const mem = (init: Record<string, string> = {}) => {
  const m = new Map(Object.entries(init));
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
};
const st = (a11y: Partial<{ contrast: boolean; colorblind: boolean }> = {}, panel: string | null = null) => ({ a11y, panel }) as unknown as GameState;

describe('S-be00b74 «show danger zones bolder»', () => {
  it('names the real switch (from i18n, with fallbacks), RU / EN', () => {
    expect(boldZonesLine(false, t)).toBe('Hard to see the danger circles? Family & PIN → contrast shows them bolder');
    expect(boldZonesLine(true, (k) => k)).toBe('Плохо видно круги опасности? «Семья и PIN» → «контраст» — покажет их ярче');
  });

  it('once per device, on a new danger circle, after the first-fight hint, with the overlay off', () => {
    const said: string[] = [];
    const say = (x: string) => void said.push(x);
    const store = mem();
    const tip = new BoldZonesTip(store);
    expect(tip.tick(st(), 0, false, t, say, false)).toBeNull(); // first frame: just reads the count
    expect(tip.tick(st(), 1, false, t, say, false)).toBeNull(); // no first-fight hint yet
    store.setItem('tf.b1.firstFightHint', '1');
    expect(tip.tick(st(), 1, false, t, say, false)).toBeNull(); // no new circle
    expect(tip.tick(st({ contrast: true }), 2, false, t, say, false)).toBeNull(); // overlay already on
    expect(tip.tick(st(), 3, false, t, say, true)).toBeNull(); // banner busy
    expect(tip.tick(st({}, 'inventory'), 4, false, t, say, false)).toBeNull(); // a panel is open
    expect(tip.tick(st(), 5, false, t, say, false)).toMatch(/bolder/);
    expect(tip.tick(st(), 6, false, t, say, false)).toBeNull();
    expect(said).toHaveLength(1);
    expect(store.m.get(BOLD_KEY)).toBe('1');
    expect(new BoldZonesTip(store).tick(st(), 7, false, t, say, false)).toBeNull(); // a new session on this device: still told
  });

  it('the parent hint reset brings it back', () => {
    expect(ONE_TIME_HINT_KEYS).toContain(BOLD_KEY);
    const store = mem({ [BOLD_KEY]: '1', 'tf.b1.firstFightHint': '1' });
    const tip = new BoldZonesTip(store);
    tip.tick(st(), 0, false, t, () => {}, false);
    resetCombatHints({ removeItem: (k) => void store.m.delete(k) });
    store.setItem('tf.b1.firstFightHint', '1'); // the first-fight hint was shown again
    expect(tip.tick(st(), 1, false, t, () => {}, false)).toMatch(/bolder/);
  });
});
