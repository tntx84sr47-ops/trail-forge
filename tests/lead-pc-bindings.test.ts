import { describe, expect, it } from 'vitest';
import {
  ACTIONS,
  buildLookup,
  codeLabel,
  defaultBindings,
  keyLabelFor,
  loadBindings,
  normalizeBindings,
  rebind,
  saveBindings,
} from '../client/src/input/bindings.ts';

const mem = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

describe('PC bindings', () => {
  it('defaults: no code is bound to two actions, Escape is never bound', () => {
    const lookup = buildLookup(defaultBindings());
    for (const [code, acts] of lookup) expect(acts.length, code).toBe(1);
    expect(lookup.has('Escape')).toBe(false);
    expect(lookup.get('KeyW')).toEqual(['forward']);
    expect(lookup.get('Mouse2')).toEqual(['aim']);
    expect(lookup.get('KeyF')).toEqual(['aim']);
    for (const a of ACTIONS) expect(defaultBindings().keys[a].some((c) => c), a).toBe(true);
  });

  it('rebinding a used key takes it from the other action and reports it', () => {
    const r = rebind(defaultBindings(), 'jump', 1, 'KeyE');
    expect(r.ok).toBe(true);
    expect(r.displaced).toBe('interact');
    expect(r.bindings.keys.jump).toEqual(['Space', 'KeyE']);
    expect(r.bindings.keys.interact).toEqual([null, null]);
    for (const [, acts] of buildLookup(r.bindings)) expect(acts.length).toBe(1);
  });

  it('rebinding to the same slot is a no-op without displacing anything', () => {
    const r = rebind(defaultBindings(), 'jump', 0, 'Space');
    expect(r.displaced).toBeNull();
    expect(r.bindings.keys.jump[0]).toBe('Space');
  });

  it('Escape is reserved and the original table is returned', () => {
    const b = defaultBindings();
    const r = rebind(b, 'jump', 0, 'Escape');
    expect(r.ok).toBe(false);
    expect(r.reason).toBe('reserved');
    expect(r.bindings).toBe(b);
  });

  it('clearing a slot works and the table is not mutated', () => {
    const b = defaultBindings();
    const r = rebind(b, 'forward', 1, null);
    expect(r.bindings.keys.forward).toEqual(['KeyW', null]);
    expect(b.keys.forward).toEqual(['KeyW', 'ArrowUp']);
  });

  it('saves and loads; garbage, unknown actions and duplicate codes are repaired', () => {
    const st = mem();
    const r = rebind(defaultBindings(), 'craft', 0, 'KeyZ');
    saveBindings(r.bindings, st);
    expect(loadBindings(st).keys.craft[0]).toBe('KeyZ');
    st.setItem('tf-bindings', '{not json');
    expect(loadBindings(st)).toEqual(defaultBindings());
    const n = normalizeBindings({ keys: { jump: ['KeyW', 'Escape'], nonsense: ['KeyQ', null], forward: ['KeyW', null] } });
    expect(n.keys.forward[0]).toBe('KeyW'); // first action in table order keeps a doubled code
    expect(n.keys.jump[0]).toBeNull();
    expect(n.keys.jump[1]).toBeNull(); // Escape dropped
    for (const [, acts] of buildLookup(n)) expect(acts.length).toBe(1);
  });

  it('labels are short and readable', () => {
    expect(codeLabel('KeyW')).toBe('W');
    expect(codeLabel('Digit3')).toBe('3');
    expect(codeLabel('Mouse2')).toBe('RMB');
    expect(codeLabel(null)).toBe('—');
    expect(keyLabelFor(defaultBindings(), 'interact')).toBe('E');
  });
});

import { PAD_BUTTONS as PADB, normalizePad, rebindPad } from '../client/src/input/bindings.ts';
describe('rebindable pad table', () => {
  it('defaults round-trip and garbage falls back', () => {
    expect(normalizePad(null)).toEqual(PADB);
    expect(normalizePad({ jump: 99, aim: 'x' })).toEqual(PADB);
  });
  it('a button owned by another action swaps, nothing is ever doubled', () => {
    const r = rebindPad({ ...PADB }, 'jump', 2); // jump A -> X, interact had X
    expect(r.ok).toBe(true);
    expect(r.swapped).toBe('interact');
    expect(r.table.jump).toBe(2);
    expect(r.table.interact).toBe(0);
    const vals = Object.values(r.table);
    expect(new Set(vals).size).toBe(vals.length);
  });
  it('Start is reserved and unknown actions are refused', () => {
    expect(rebindPad({ ...PADB }, 'jump', 9).ok).toBe(false);
    expect(rebindPad({ ...PADB }, 'hotbar1', 3).ok).toBe(false);
  });
  it('a saved table with duplicates keeps one owner per button', () => {
    const t = normalizePad({ jump: 5, hotbarNext: 5 });
    const vals = Object.values(t);
    expect(new Set(vals).size).toBe(vals.length);
  });
});
