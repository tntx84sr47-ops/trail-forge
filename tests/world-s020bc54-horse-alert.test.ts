import { describe, expect, it } from 'vitest';
import { brokenGearKeys, gearAlert, horseAlertCss } from '../client/src/ui/horse-broken';

/** WORLD S-020bc54: the mount bar pulses red while a broken horse-gear piece has not been looked at in the Stable. */
describe('WORLD S-020bc54 mount-bar alert for broken horse gear', () => {
  const broken = { horseshoes: { id: 'iron_shoes', uid: 'u1', cond: 0, max: 160 }, stirrups: { id: 'iron_stirrups', uid: 'u2', cond: 40, max: 80 } };
  it('keys a broken piece by slot and uid', () => {
    expect(brokenGearKeys(broken)).toEqual(['horseshoes:u1']);
    expect(brokenGearKeys({})).toEqual([]);
  });
  it('alerts until the Stable is opened, then stays quiet', () => {
    const seen = new Set<string>();
    const k = brokenGearKeys(broken);
    expect(gearAlert(seen, k, false)).toBe(true);
    expect(gearAlert(seen, k, true)).toBe(false); // looked at it in the Stable
    expect(gearAlert(seen, k, false)).toBe(false); // closed again: still quiet
  });
  it('a repaired piece that breaks again alerts again; a second piece breaking alerts too', () => {
    const seen = new Set<string>();
    gearAlert(seen, ['horseshoes:u1'], true);
    expect(gearAlert(seen, [], false)).toBe(false); // repaired
    expect(seen.size).toBe(0);
    expect(gearAlert(seen, ['horseshoes:u1'], false)).toBe(true); // broke again
    gearAlert(seen, ['horseshoes:u1'], true);
    expect(gearAlert(seen, ['horseshoes:u1', 'stirrups:u2'], false)).toBe(true);
  });
  it('no alert with nothing broken; motion respects reduced-motion', () => {
    expect(gearAlert(new Set(), [], false)).toBe(false);
    expect(horseAlertCss()).toContain('prefers-reduced-motion');
  });
});

describe('WORLD S-422c7db count of broken horse-gear pieces', () => {
  it('no badge for 0 or 1, the number for 2+', async () => {
    const { gearCountBadge, horseAlertCss } = await import('../client/src/ui/horse-broken');
    expect(gearCountBadge(0)).toBe('');
    expect(gearCountBadge(1)).toBe('');
    expect(gearCountBadge(2)).toBe('2');
    expect(gearCountBadge(8)).toBe('8');
    expect(horseAlertCss()).toContain('attr(data-gear-count)');
  });
});
