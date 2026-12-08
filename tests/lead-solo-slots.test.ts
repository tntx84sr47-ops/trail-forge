/* LEAD S-455f725: offline save slots (pure rules; the legacy v1 / v2 autosaves keep their old keys). */
import { describe, it, expect } from 'vitest';
import { MAX_SOLO, SOLO_KEY, dropSlot, idbKey, isLegacy, lastSlot, legacyId, loadSlots, mirrorKey, newSlotId, saveSlots, soloAtCap, touchSlot, withLegacy, type SoloSlot } from '../client/src/save/solo-slots';

const mem = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};

describe('solo slots', () => {
  it('legacy slots keep the storage keys every earlier build used', () => {
    expect(idbKey('1')).toBe('autosave');
    expect(idbKey('2')).toBe('autosave-v2');
    expect(mirrorKey('1')).toBe('tf.autosave.v1');
    expect(mirrorKey('2')).toBe('tf.autosave.v2');
    expect(legacyId(1)).toBe('1');
    expect(legacyId(2)).toBe('2');
    expect(isLegacy('1') && isLegacy('2') && !isLegacy('n1abc')).toBe(true);
    expect(idbKey('nabc12')).toBe('autosave-nabc12');
    expect(mirrorKey('nabc12')).toBe('tf.autosave.nabc12');
  });

  it('a new slot id never collides with a legacy id or an existing slot', () => {
    let l: SoloSlot[] = [];
    const seen = new Set<string>();
    for (let i = 0; i < 20; i++) {
      const id = newSlotId(l, 1_700_000_000_000); // same millisecond on purpose
      expect(isLegacy(id)).toBe(false);
      expect(seen.has(id)).toBe(false);
      seen.add(id);
      l = touchSlot(l, { id, name: 'w' + i, v: 2 }, 1 + i);
    }
    expect(l).toHaveLength(20);
  });

  it('touch keeps the name, puts the played slot first; drop removes exactly one', () => {
    let l = touchSlot([], { id: 'na', name: 'Camp A', v: 2 }, 10);
    l = touchSlot(l, { id: 'nb', name: 'Camp B', v: 1 }, 20);
    l = touchSlot(l, { id: 'na', name: '', v: 2 }, 30);
    expect(l.map((x) => [x.id, x.name, x.last])).toEqual([['na', 'Camp A', 30], ['nb', 'Camp B', 20]]);
    expect(dropSlot(l, 'na').map((x) => x.id)).toEqual(['nb']);
  });

  it('the 6th asks; legacy saves found on disk join the list once and are never duplicated', () => {
    let l: SoloSlot[] = [];
    for (let i = 0; i < MAX_SOLO - 1; i++) l = touchSlot(l, { id: 'n' + i, name: 'w' + i, v: 2 }, i);
    expect(soloAtCap(l)).toBe(false);
    l = withLegacy(l, [{ v: 1, at: 5 }], (v) => 'legacy ' + v);
    expect(l.find((x) => x.id === '1')!.name).toBe('legacy 1');
    expect(soloAtCap(l)).toBe(true);
    expect(withLegacy(l, [{ v: 1, at: 9 }], () => 'again')).toHaveLength(MAX_SOLO);
  });

  it('Continue opens the active slot if it exists, else the most recently played', () => {
    const l = [{ id: 'a', name: 'A', v: 2 as const, last: 5 }, { id: 'b', name: 'B', v: 2 as const, last: 9 }];
    expect(lastSlot(l, 'a')!.id).toBe('a');
    expect(lastSlot(l, 'gone')!.id).toBe('b');
    expect(lastSlot([], null)).toBeNull();
  });

  it('storage round trip tolerates garbage and keeps names short', () => {
    const s = mem();
    s.setItem(SOLO_KEY, '{bad');
    expect(loadSlots(s)).toEqual([]);
    s.setItem(SOLO_KEY, JSON.stringify([null, { id: 'BAD ID' }, { id: 'ok1', name: 'x'.repeat(60), v: 9, last: 3 }]));
    const l = loadSlots(s);
    expect(l).toHaveLength(1);
    expect(l[0]).toMatchObject({ id: 'ok1', v: 1 });
    expect(l[0]!.name).toHaveLength(24);
    saveSlots(s, touchSlot(l, { id: 'ok2', name: 'two', v: 2 }, 8));
    expect(loadSlots(s).map((x) => x.id)).toEqual(['ok2', 'ok1']);
  });
});
