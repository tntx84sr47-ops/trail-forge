// S-a9f217c: the bold danger-zone overlay is on by default during a person's first fight (client/src/combat/first-fight-aid.ts).
import { describe, it, expect } from 'vitest';
import { FIGHT_GAP, FIRST_AID_KEY, FirstFightAid, inFight } from '../client/src/combat/first-fight-aid.ts';
import { HINT_KEYS } from '../client/src/start/hint-scope.ts';
import { ONE_TIME_HINT_KEYS, resetCombatHints } from '../client/src/combat/hint-reset.ts';
import type { GameState } from '../shared/types.ts';

const mem = (init: Record<string, string> = {}) => {
  const m = new Map(Object.entries(init));
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), m };
};
const st = (mobs: { mode: string; x: number; z: number }[] = [], bosses: { mode: string; x: number; z: number }[] = []) =>
  ({ player: { position: { x: 0, y: 0, z: 0 } }, combat: { mobs, bosses } }) as unknown as GameState;

describe('S-a9f217c bold zones in the first fight', () => {
  it('a fight = a creature fighting near the player (mob 14 m, boss 30 m); calm / far / idle ones do not count', () => {
    expect(inFight(st())).toBe(false);
    expect(inFight(st([{ mode: 'approach', x: 5, z: 5 }]))).toBe(true);
    expect(inFight(st([{ mode: 'approach', x: 30, z: 0 }]))).toBe(false);
    expect(inFight(st([{ mode: 'calmed', x: 1, z: 0 }, { mode: 'idle', x: 2, z: 0 }]))).toBe(false);
    expect(inFight(st([], [{ mode: 'telegraph', x: 25, z: 0 }]))).toBe(true);
    expect(inFight(st([], [{ mode: 'calmed', x: 5, z: 0 }]))).toBe(false);
  });

  it('on until the first fight is over (FIGHT_GAP s quiet after a fight), then off for good on this profile', () => {
    const store = mem();
    const a = new FirstFightAid(store);
    expect(a.tick(st(), 30)).toBe(true); // no fight yet: still on (waiting for the first)
    expect(a.tick(st([{ mode: 'attack', x: 3, z: 0 }]), 1)).toBe(true);
    expect(a.tick(st(), FIGHT_GAP - 1)).toBe(true);
    expect(a.tick(st([{ mode: 'telegraph', x: 3, z: 0 }]), 0.1)).toBe(true); // it came back: the quiet restarts
    expect(a.tick(st(), FIGHT_GAP - 0.5)).toBe(true);
    expect(a.tick(st(), 1)).toBe(false);
    expect(store.getItem(FIRST_AID_KEY)).toBe('1');
    expect(new FirstFightAid(store).on).toBe(false); // next launch
    expect(a.tick(st([{ mode: 'attack', x: 3, z: 0 }]), 1)).toBe(false);
  });

  it('a per-person hint key: in hint-scope HINT_KEYS and cleared by the parent reset (which turns it back on)', () => {
    expect(HINT_KEYS).toContain(FIRST_AID_KEY);
    expect(ONE_TIME_HINT_KEYS).toContain(FIRST_AID_KEY);
    const store = mem({ [FIRST_AID_KEY]: '1' });
    const a = new FirstFightAid(store);
    expect(a.tick(st(), 0.1)).toBe(false);
    resetCombatHints(store);
    expect(a.tick(st(), 0.1)).toBe(true);
  });

  it('a profile swap that puts the key back turns it off', () => {
    const store = mem();
    const a = new FirstFightAid(store);
    expect(a.tick(st(), 0.1)).toBe(true);
    store.setItem(FIRST_AID_KEY, '1');
    expect(a.tick(st(), 0.1)).toBe(false);
  });
});

describe('S-ed05fea first-fight legend', () => {
  it('once, at a new danger circle while the first-fight overlay is on; waits for a busy banner; RU / EN', async () => {
    const { FirstFightLegend, legendLine } = await import('../client/src/combat/first-fight-aid.ts');
    expect(legendLine(false)).toBe('The white line runs to the edge — when it gets there, the hit comes. Step out!');
    expect(legendLine(true)).toMatch(/^Белая линия бежит к краю круга/);
    const said: string[] = [];
    const say = (x: string) => void said.push(x);
    const l = new FirstFightLegend();
    expect(l.tick(true, 0, false, say, false)).toBeNull(); // first frame reads the count
    expect(l.tick(true, 0, false, say, false)).toBeNull(); // no circle yet
    expect(l.tick(true, 1, false, say, true)).toBeNull(); // banner busy: waits
    expect(l.tick(true, 1, false, say, false)).toMatch(/white line/);
    expect(l.tick(true, 2, false, say, false)).toBeNull(); // once
    const off = new FirstFightLegend();
    off.tick(false, 0, false, say, false);
    expect(off.tick(false, 1, false, say, false)).toBeNull(); // the first fight is over: never
    expect(said).toHaveLength(1);
  });
});

describe('S-c6c3fc7 legend again after a hit', () => {
  it('a hit after the legend → said once more (first fight only), never a third time; a hit before it changes nothing', async () => {
    const { FirstFightLegend } = await import('../client/src/combat/first-fight-aid.ts');
    const said: string[] = [];
    const say = (x: string) => void said.push(x);
    const l = new FirstFightLegend();
    l.hit(); // before the legend: nothing
    l.tick(true, 0, false, say, false);
    l.tick(true, 1, false, say, false);
    expect(said).toHaveLength(1);
    expect(l.tick(true, 1, false, say, false)).toBeNull();
    l.hit();
    expect(l.tick(true, 1, false, say, true)).toBeNull(); // busy banner: waits
    expect(l.tick(true, 1, false, say, false)).toMatch(/white line/);
    l.hit();
    expect(l.tick(true, 2, false, say, false)).toBeNull();
    expect(said).toHaveLength(2);
    const over = new FirstFightLegend();
    over.tick(true, 0, false, say, false);
    over.tick(true, 1, false, say, false);
    over.hit();
    expect(over.tick(false, 1, false, say, false)).toBeNull(); // the first fight ended: no repeat
  });
});
