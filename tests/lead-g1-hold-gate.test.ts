import { describe, it, expect } from 'vitest';
import { holdGate, HOLD_GRACE_MS, uiHoldsInput } from '../client/src/ui/input-hold.ts';

// LEAD G1: a card never opens under a held Fire / aim; opens HOLD_GRACE_MS after release; a shown card stays.
describe('LEAD G1: hold gate', () => {
  it('defers a hidden card while holding and for the grace after release', () => {
    let t = 1000;
    let holding = true;
    const g = holdGate(() => t, () => holding);
    const s = { player: { aiming: false } };
    expect(g.mayOpen(true, s)).toBe(false);
    holding = false;
    t += HOLD_GRACE_MS - 1;
    expect(g.mayOpen(true, s)).toBe(false);
    t += 1;
    expect(g.mayOpen(true, s)).toBe(true);
  });
  it('never hides a card that is already on screen', () => {
    const g = holdGate(() => 0, () => true);
    expect(g.mayOpen(false, { player: {} })).toBe(true);
  });
  it('reads aiming and the pressed Fire buttons', () => {
    const none = { querySelector: () => null };
    const fire = { querySelector: (q: string) => (q.includes('fire2') ? ({} as Element) : null) };
    expect(uiHoldsInput({ player: { aiming: true } }, none)).toBe(true);
    expect(uiHoldsInput({ player: { aiming: false } }, none)).toBe(false);
    expect(uiHoldsInput({ player: {} }, fire)).toBe(true);
  });
});
