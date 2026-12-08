// S-42f44e9: a boss turning dizzy in Family / Classic gets «Тинник: голова кружится — давай, сейчас!» / "Tinnik: dizzy — now!".
import { describe, it, expect } from 'vitest';
import { DIZZY_GAP, DizzyCalls, dizzyLine } from '../client/src/combat/boss-encounter.ts';

describe('S-42f44e9 «dizzy — now!»', () => {
  it('RU / EN with the short name (before the comma), no RU gender agreement needed', () => {
    expect(dizzyLine('boss_tinnik', true)).toBe('Тинник: голова кружится — давай, сейчас!');
    expect(dizzyLine('boss_tinnik', false)).toBe('Tinnik: dizzy — now!');
    expect(dizzyLine('boss_thorn_queen', false)).toBe('The Thorn Queen: dizzy — now!');
    expect(dizzyLine('boss_unknown', false)).toBe('boss_unknown: dizzy — now!');
  });

  it('said on the step into dizzy only, at most once per DIZZY_GAP s per boss, bosses apart', () => {
    const c = new DizzyCalls();
    const frame = (dt: number, uid: string, dizzy: boolean) => (c.tick(dt), c.call(uid, dizzy));
    expect(frame(0.1, 'a', false)).toBe(false);
    expect(frame(0.1, 'a', true)).toBe(true);
    expect(frame(0.1, 'a', true)).toBe(false); // still dizzy: once
    expect(frame(0.1, 'b', true)).toBe(true); // another boss: its own call
    expect(frame(0.1, 'a', false)).toBe(false);
    expect(frame(0.1, 'a', true)).toBe(false); // dizzy again too soon
    frame(0.1, 'a', false);
    expect(frame(DIZZY_GAP, 'a', true)).toBe(true);
    // a busy top line (the name card) defers the call until it is free, while the boss is still dizzy
    const d = new DizzyCalls();
    expect(d.call('x', true, true)).toBe(false);
    expect(d.call('x', true, true)).toBe(false);
    expect(d.call('x', true, false)).toBe(true);
    expect(d.call('x', true, false)).toBe(false);
    c.keep(new Set(['b']));
    expect(c.call('a', false)).toBe(false);
  });
});
