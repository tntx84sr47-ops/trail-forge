import { describe, expect, it } from 'vitest';
import { HORSE_SEEN_PREFIX, gearAlert, parseSeen } from '../client/src/ui/horse-broken';

/** WORLD S-3bed061: the mount-bar broken-gear alert remembers what was seen in the Stable across a reload. */
describe('WORLD S-3bed061 horse alert seen set survives a reload', () => {
  it('reads back a stored list and ignores junk', () => {
    expect(parseSeen('["horseshoes:zz-shoes"]')).toEqual(['horseshoes:zz-shoes']);
    expect(parseSeen(null)).toEqual([]);
    expect(parseSeen('')).toEqual([]);
    expect(parseSeen('{bad')).toEqual([]);
    expect(parseSeen('{"a":1}')).toEqual([]);
    expect(parseSeen('[1,"x",null]')).toEqual(['x']);
    expect(parseSeen(JSON.stringify(Array.from({ length: 40 }, (_, i) => 's' + i)))).toHaveLength(16);
  });
  it('a reloaded seen set keeps a seen piece quiet but a newly broken one alerts', () => {
    const seen = new Set(parseSeen('["horseshoes:zz-shoes"]'));
    expect(gearAlert(seen, ['horseshoes:zz-shoes'], false)).toBe(false);
    expect(gearAlert(seen, ['horseshoes:zz-shoes', 'stirrups:zz-st'], false)).toBe(true);
  });
  it('keys are per horse', () => {
    expect(HORSE_SEEN_PREFIX).toBe('tf.horseGearSeen.');
  });
});

describe('WORLD S-3bed061 empty slots keep the seen set', () => {
  it('an empty slot (gear not loaded yet / piece in the bag) does not forget; a whole piece back in the slot does', () => {
    const seen = new Set(['horseshoes:a']);
    expect(gearAlert(seen, [], false, new Set())).toBe(false);
    expect([...seen]).toEqual(['horseshoes:a']);
    expect(gearAlert(seen, ['horseshoes:a'], false, new Set(['horseshoes']))).toBe(false);
    gearAlert(seen, [], false, new Set(['horseshoes']));
    expect([...seen]).toEqual([]);
    expect(gearAlert(seen, ['horseshoes:a'], false, new Set(['horseshoes']))).toBe(true);
  });
});
