import { describe, it, expect } from 'vitest';
import { can, roleOf } from '../shared/rights.ts';
import { rightsView } from '../client/src/ui/panels/rights-view.ts';
import type { GameState } from '../shared/types.ts';

const room = (meHost: boolean, otherHost: boolean, myProfile: 'adult' | 'child') =>
  ({
    activeId: 'me',
    players: {
      me: { id: 'me', profile: myProfile, char: 'hero', online: true, host: true /* the replica forces this */ },
      other: { id: 'other', profile: 'adult', char: 'hero', online: true, host: otherHost },
    },
    __meHost: meHost,
  }) as unknown as GameState;

describe('T-23 rightsView (replica marks the local player as host)', () => {
  const crate = { owner: 'other', access: 'family' as const };
  it('a kid joining a family room is a child for rights, not a host', () => {
    const st = room(false, true, 'child');
    expect(roleOf(st, 'me', crate)).toBe('host'); // raw replica: wrong
    const v = rightsView(st);
    expect(roleOf(v, 'me', crate)).toBe('child');
    expect(can(v, 'me', 'store_put', crate)).toBe(true);
    expect(can(v, 'me', 'store_take', crate)).toBe(false);
  });
  it('the real host stays host when nobody else is', () => {
    const st = room(true, false, 'adult');
    expect(roleOf(rightsView(st), 'me', crate)).toBe('host');
    expect(can(rightsView(st), 'me', 'store_take', crate)).toBe(true);
  });
  it('an adult guest can take from a family crate but cannot change access', () => {
    const v = rightsView(room(false, true, 'adult'));
    expect(can(v, 'me', 'store_take', crate)).toBe(true);
    expect(can(v, 'me', 'setAccess', crate)).toBe(false);
  });
});
