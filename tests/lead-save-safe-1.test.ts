/* LEAD SAVE-SAFE-1: the world is copied untouched before a different build first opens it; restore keeps the current one. */
import { describe, it, expect } from 'vitest';
import type { Store } from '../server/world/hub.ts';
import { PreMigrate, preKey, verKey, PRE_SLOTS } from '../server/world/room-premigrate.ts';

function memStore(): Store & { m: Map<string, string> } {
  const m = new Map<string, string>();
  return { m, get: async (k) => m.get(k), put: async (k, v) => void m.set(k, v), del: async (k) => void m.delete(k) };
}
const clock = { t: 1000 };
const now = () => clock.t;

describe('pre-migration copy (SAVE-SAFE-1)', () => {
  it('copies the stored world once per new build, byte for byte, and not again for the same build', async () => {
    clock.t = 1000; // ==== LIVEOPS ==== Nightly 2934327613: the shared clock is moved by later tests; a shuffled order ran them first
    const st = memStore();
    const a = new PreMigrate(st, now, 'aaa');
    expect(await a.beforeOpen('R1', 'WORLD-A')).toBe(true); // first time: no stamp yet = "unknown"
    expect(st.m.get(preKey('R1', 0))).toBe('WORLD-A');
    expect(await a.beforeOpen('R1', 'WORLD-A2')).toBe(false); // same build: nothing
    expect(st.m.get(preKey('R1', 0))).toBe('WORLD-A');
    const b = new PreMigrate(st, now, 'bbb');
    clock.t = 2000;
    expect(await b.beforeOpen('R1', 'WORLD-A2')).toBe(true);
    expect(st.m.get(preKey('R1', 0))).toBe('WORLD-A2');
    expect(st.m.get(preKey('R1', 1))).toBe('WORLD-A');
    expect(st.m.get(verKey('R1'))).toBe('bbb');
    expect(await b.info('R1')).toEqual([
      { slot: 0, from: 'aaa', to: 'bbb', at: 2000 },
      { slot: 1, from: 'unknown', to: 'aaa', at: 1000 },
    ]);
  });
  it('keeps only PRE_SLOTS copies and never touches the live sim: key', async () => {
    const st = memStore();
    st.m.set('sim:R2', 'LIVE');
    for (const b of ['b1', 'b2', 'b3', 'b4']) await new PreMigrate(st, now, b).beforeOpen('R2', 'W-' + b);
    expect(st.m.get('sim:R2')).toBe('LIVE');
    expect([...st.m.keys()].filter((k) => /^simpre:R2:\d$/.test(k)).length).toBe(PRE_SLOTS);
    expect((await new PreMigrate(st, now, 'b4').info('R2')).length).toBe(PRE_SLOTS);
  });
  it('a brand-new room (nothing stored) only gets the stamp', async () => {
    const st = memStore();
    expect(await new PreMigrate(st, now, 'x').beforeOpen('R3', undefined)).toBe(false);
    expect(st.m.get(verKey('R3'))).toBe('x');
    expect(st.m.has(preKey('R3', 0))).toBe(false);
  });
  it('restore puts the copy back and keeps the current world under simbad:', async () => {
    const st = memStore();
    const p = new PreMigrate(st, now, 'b1');
    await p.beforeOpen('R4', 'BEFORE');
    st.m.set('sim:R4', 'BROKEN-BY-UPDATE');
    clock.t = 5000;
    expect(await p.restore('R4', 0)).toBe(true);
    expect(st.m.get('sim:R4')).toBe('BEFORE');
    expect(st.m.get('simbad:R4:5000')).toBe('BROKEN-BY-UPDATE');
    expect(await p.restore('R4', 7)).toBe(false);
    expect(await p.restore('R4', 1)).toBe(false);
  });
  it('dropping a room removes its copies; a damaged info key reads as empty', async () => {
    const st = memStore();
    const p = new PreMigrate(st, now, 'b1');
    await p.beforeOpen('R5', 'W');
    st.m.set('simpre:R5:info', '{not json');
    expect(await p.info('R5')).toEqual([]);
    await p.drop('R5');
    expect([...st.m.keys()].filter((k) => k.includes('R5'))).toEqual([]);
  });
});
