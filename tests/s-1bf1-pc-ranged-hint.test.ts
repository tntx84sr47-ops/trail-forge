/* S-1bf19c5 — the one-time PC line on how to shoot: keys from the current bindings (F; RMB + LMB), RU / EN, once per tool,
   never for touch / gamepad, never over a window; the crossbow only where it is offered (Hardcore). */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import type { GameState } from '../shared/types.ts';
import { loadBindings } from '../client/src/input/bindings.ts';
import { PcRangedHint, pcRangedLine } from '../client/src/combat/pc-ranged-hint.ts';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };
const noStore = { getItem: () => null, setItem: () => {} };
function st(tool: string, hardcore = false): GameState {
  const g = createGame({ seed: 3 });
  g.command({ type: 'setFamily', on: false });
  if (hardcore) { g.state.parental.hardcoreUnlocked = true; (g.state as GameState & { hardcore?: boolean }).hardcore = true; }
  g.state.hotbar[g.state.hotbarIndex] = tool as never;
  return g.state;
}

describe('S-1bf19c5 PC ranged hint', () => {
  const b = loadBindings(noStore as never);
  it('default keys: F to hold, RMB + LMB as the pair (RU / EN)', () => {
    expect(pcRangedLine('bow', b, true)).toBe('Лук: зажми F — натяг, отпусти — выстрел. Или держи ПКМ и жми ЛКМ.');
    expect(pcRangedLine('bow', b, false)).toBe('Bow: hold F to draw, let go to loose. Or hold RMB and press LMB.');
    expect(pcRangedLine('sling', b, false)).toContain('Sling: hold F to spin, let go to throw');
  });
  it('a rebind shows the new key; only a mouse aim = no pair', () => {
    const r = { keys: { ...b.keys, aim: ['Mouse2', 'KeyQ'] } } as typeof b;
    expect(pcRangedLine('bow', r, false)).toBe('Bow: hold Q to draw, let go to loose. Or hold RMB and press LMB.');
    const m = { keys: { ...b.keys, aim: ['Mouse2', null] } } as typeof b;
    expect(pcRangedLine('bow', m, false)).toBe('Bow: hold RMB to draw, let go to loose.');
  });
  it('once per tool per device; not on touch; not over a window', () => {
    const h = new PcRangedHint(mem());
    const s = st('bow');
    expect(h.next(s, false, false, b)).toBeNull(); // touch
    s.hotbar[s.hotbarIndex] = 'axe' as never;
    h.next(s, true, false, b);
    s.panel = 'inventory' as never;
    s.hotbar[s.hotbarIndex] = 'bow' as never;
    expect(h.next(s, true, false, b)).toBeNull(); // window open
    s.panel = null as never;
    expect(h.next(s, true, false, b)).toContain('Bow:');
    expect(h.next(s, true, false, b)).toBeNull(); // same frame-on-frame
    s.hotbar[s.hotbarIndex] = 'axe' as never; h.next(s, true, false, b);
    s.hotbar[s.hotbarIndex] = 'bow' as never;
    expect(h.next(s, true, false, b)).toBeNull(); // already seen on this device
    s.hotbar[s.hotbarIndex] = 'sling' as never;
    expect(h.next(s, true, true, b)).toContain('Праща:');
  });
  it('crossbow: only in Hardcore', () => {
    expect(new PcRangedHint(mem()).next(st('crossbow'), true, false, b)).toBeNull();
    expect(new PcRangedHint(mem()).next(st('crossbow', true), true, false, b)).toContain('Crossbow:');
  });
});
