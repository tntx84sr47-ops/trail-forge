import { describe, expect, it } from 'vitest';
import type { PlacedBuild } from '../shared/types.ts';
import { LOCKS_MAX, lockedNear, lockKey, lockLook } from '../client/src/world/crate-lock-model.ts';

const crate = (uid: string, x: number, extra: Record<string, unknown> = {}) => ({ uid, id: 'crate', x, y: 0, z: 0, rot: 0, ...extra }) as unknown as PlacedBuild;

describe('GFX-40 a crate shows who can open it', () => {
  it('personal → padlock, family → peg, public → open; legacy locked → padlock; not a crate / village / unfinished → none', () => {
    expect(lockLook(crate('a', 0, { access: 'personal' }))).toBe('padlock');
    expect(lockLook(crate('a', 0, { access: 'family' }))).toBe('peg');
    expect(lockLook(crate('a', 0, { access: 'public' }))).toBe('open');
    expect(lockLook(crate('a', 0, { locked: true }))).toBe('padlock');
    expect(lockLook(crate('a', 0))).toBe('open');
    expect(lockLook(crate('a', 0, { id: 'wall' }))).toBeNull();
    expect(lockLook(crate('a', 0, { native: true }))).toBeNull();
    expect(lockLook(crate('a', 0, { stage: 'frame' }))).toBeNull();
  });

  it('the nearest crates within range, at most LOCKS_MAX; the key follows access', () => {
    const many = Array.from({ length: 20 }, (_, i) => crate(`c${i}`, i, { access: 'family' }));
    const near = lockedNear(many, { x: 0, z: 0 }, 50);
    expect(near).toHaveLength(LOCKS_MAX);
    expect(near[0]!.b.uid).toBe('c0');
    expect(lockedNear(many, { x: 0, z: 0 }, 2.5).map((l) => l.b.uid)).toEqual(['c0', 'c1', 'c2']);
    const k1 = lockKey(lockedNear([crate('a', 0, { access: 'family' })], { x: 0, z: 0 }, 5));
    const k2 = lockKey(lockedNear([crate('a', 0, { access: 'personal' })], { x: 0, z: 0 }, 5));
    expect(k1).not.toBe(k2);
  });
});
