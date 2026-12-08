// LIVEOPS S-5951608: the hub refuses a child's hello auto-enter into a Hardcore world → the phone shows the plate.
import { describe, expect, it } from 'vitest';
import { adultsOnlyAction, ADULTS_ONLY } from '../client/src/net/adults-only';

describe('S-5951608 adultsOnlyAction', () => {
  const err = { k: 'error', code: ADULTS_ONLY };
  it('booted into that online world → leave (plate + back to the local world)', () => {
    expect(adultsOnlyAction(err, { inNetWorld: true, panel: null })).toBe('leave');
    expect(adultsOnlyAction(err, { inNetWorld: true, panel: 'together' })).toBe('leave');
  });
  it('local play → plate only; the Together panel shows its own line', () => {
    expect(adultsOnlyAction(err, { inNetWorld: false, panel: null })).toBe('toast');
    expect(adultsOnlyAction(err, { inNetWorld: false, panel: 'together' })).toBe('none');
  });
  it('other errors and events are not touched', () => {
    expect(adultsOnlyAction({ k: 'error', code: 'no_room' }, { inNetWorld: true, panel: null })).toBe('none');
    expect(adultsOnlyAction({ k: 'snap' }, { inNetWorld: true, panel: null })).toBe('none');
  });
});
