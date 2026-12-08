/* LEAD S-b6a5199: a family keeps up to 5 worlds; the 6th asks which old one to replace (pure list rules). */
import { describe, it, expect } from 'vitest';
import { MAX_WORLDS, WORLDS_KEY, atWorldCap, forgetWorld, loadWorlds, newWorldVersion, ownedCount, rememberWorld, replaceable, saveWorlds, type KnownWorld } from '../client/src/start/worlds';

const mem = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};
const w = (code: string, extra: Partial<KnownWorld> = {}): Omit<KnownWorld, 'last'> => ({ code, name: code, mapId: 'moontrail', worldV: 2, seed: 1, mine: true, ...extra });

describe('worlds list', () => {
  it('keeps the newest first and never drops anything by itself', () => {
    let l: KnownWorld[] = [];
    for (let i = 0; i < 8; i++) l = rememberWorld(l, w('AAAA0' + i), i + 1);
    expect(l).toHaveLength(8);
    expect(l[0]!.code).toBe('AAAA07');
    l = rememberWorld(l, w('AAAA03'), 100);
    expect(l[0]!.code).toBe('AAAA03');
    expect(l).toHaveLength(8);
  });

  it('the cap is 5 owned worlds; joined worlds do not count; a legacy world of unknown host does', () => {
    let l: KnownWorld[] = [];
    for (let i = 0; i < 4; i++) l = rememberWorld(l, w('BBBB0' + i), i);
    expect(atWorldCap(l)).toBe(false);
    l = rememberWorld(l, w('JOIN01', { mine: false }), 10);
    expect(ownedCount(l)).toBe(4);
    expect(atWorldCap(l)).toBe(false);
    l = rememberWorld(l, w('OLD001', { mine: undefined }), 11);
    expect(ownedCount(l)).toBe(5);
    expect(atWorldCap(l)).toBe(true);
    expect(MAX_WORLDS).toBe(5);
  });

  it('only owned worlds can be picked for replacement, oldest first, and a refreshed world keeps its host flag', () => {
    let l: KnownWorld[] = [];
    l = rememberWorld(l, w('CCCC01'), 5);
    l = rememberWorld(l, w('CCCC02'), 3);
    l = rememberWorld(l, w('JOIN02', { mine: false }), 1);
    expect(replaceable(l).map((x) => x.code)).toEqual(['CCCC02', 'CCCC01']);
    l = rememberWorld(l, { ...w('CCCC01'), mine: undefined }, 9);
    expect(l.find((x) => x.code === 'CCCC01')!.mine).toBe(true);
  });

  it('forget removes exactly one world', () => {
    let l = rememberWorld([], w('DDDD01'), 1);
    l = rememberWorld(l, w('DDDD02'), 2);
    expect(forgetWorld(l, 'DDDD01').map((x) => x.code)).toEqual(['DDDD02']);
    expect(forgetWorld(l, 'NOPE00')).toHaveLength(2);
  });

  it('storage round trip and garbage tolerance', () => {
    const s = mem();
    expect(loadWorlds(s)).toEqual([]);
    s.setItem(WORLDS_KEY, '{oops');
    expect(loadWorlds(s)).toEqual([]);
    s.setItem(WORLDS_KEY, JSON.stringify([{ code: 'bad' }, null, 5, { code: 'EEEE01', name: 'x'.repeat(80), seed: 3, last: 1, worldV: 7, mapId: 'florida' }]));
    const l = loadWorlds(s);
    expect(l).toHaveLength(1);
    expect(l[0]!.name).toHaveLength(24);
    expect(l[0]!.worldV).toBe(1);
    saveWorlds(s, rememberWorld(l, w('EEEE02'), 9));
    expect(loadWorlds(s).map((x) => x.code)).toEqual(['EEEE02', 'EEEE01']);
  });

  it('new worlds are v2 (owner); automated browsers keep v1 unless the URL asks', () => {
    expect(newWorldVersion({ automated: false })).toBe(2);
    expect(newWorldVersion({ automated: false, url: '1' })).toBe(1);
    expect(newWorldVersion({ automated: true })).toBe(1);
    expect(newWorldVersion({ automated: true, url: 'auto' })).toBe(2);
    expect(newWorldVersion({ automated: true, url: '2' })).toBe(2);
  });
});
