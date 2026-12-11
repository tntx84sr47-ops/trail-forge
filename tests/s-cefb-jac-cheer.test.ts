/* S-cefbbfb — Jacqueline cheers once per person after the first big calm: gentle worlds only, she must be the AI companion
   and near; the line waits CHEER_DELAY_S and for a free banner; the key is in hint-scope (parent reset / per profile). */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import type { GameState } from '../shared/types.ts';
import { CHEER_DELAY_S, JAC_CHEER_KEY, JacCheer, jacCheerLine } from '../client/src/combat/jac-cheer.ts';
import { HINT_KEYS } from '../client/src/start/hint-scope.ts';

const mem = () => { const m = new Map<string, string>(); return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };
function st(mode: 'family' | 'classic' | 'hardcore' = 'family'): GameState {
  const g = createGame({ seed: 4 });
  if (mode !== 'family') g.command({ type: 'setFamily', on: false });
  else g.state.familyMode = true;
  if (mode === 'hardcore') { g.state.parental.hardcoreUnlocked = true; (g.state as GameState & { hardcore?: boolean }).hardcore = true; }
  const p = g.state.player.position;
  Object.assign(g.state.companions.jacqueline, { x: p.x + 4, z: p.z + 2, present: true, controller: 'ai' });
  return g.state;
}
const run = (c: JacCheer, s: GameState, sec: number, blocked = false) => {
  let out: string | null = null;
  for (let t = 0; t < sec; t += 0.1) out = c.tick(s, 0.1, true, blocked) ?? out;
  return out;
};

describe('S-cefbbfb Jacqueline cheers', () => {
  it('once per person, after the delay, RU line', () => {
    const store = mem();
    const c = new JacCheer(store);
    const s = st();
    c.onCalmed(s);
    expect(run(c, s, CHEER_DELAY_S - 0.3)).toBeNull();
    expect(run(c, s, 0.6)).toBe(jacCheerLine(true));
    expect(store.m.get(JAC_CHEER_KEY)).toBe('1');
    c.onCalmed(s);
    expect(run(c, s, 3)).toBeNull();
  });
  it('waits for a free banner', () => {
    const c = new JacCheer(mem());
    const s = st('classic');
    c.onCalmed(s);
    expect(run(c, s, 3, true)).toBeNull();
    expect(run(c, s, 0.2)).toBe(jacCheerLine(true));
  });
  it('not in Hardcore, not when far, not when a child plays her, not when she is away', () => {
    const cases: [string, (s: GameState) => void][] = [
      ['far', (s) => { s.companions.jacqueline.x += 40; }],
      ['child plays her', (s) => { (s.companions.jacqueline as { controller?: string }).controller = 'p2'; }],
      ['away', (s) => { (s.companions.jacqueline as { present?: boolean }).present = false; }],
    ];
    for (const [, change] of cases) {
      const s = st();
      change(s);
      const c = new JacCheer(mem());
      c.onCalmed(s);
      expect(run(c, s, 3)).toBeNull();
    }
    const c = new JacCheer(mem());
    const h = st('hardcore');
    c.onCalmed(h);
    expect(run(c, h, 3)).toBeNull();
  });
  it('the key is per person (hint-scope)', () => {
    expect(HINT_KEYS).toContain(JAC_CHEER_KEY);
    expect(jacCheerLine(false)).toBe('Jacqueline: Hooray! So big — and calm now! 🌟');
  });
});
