/* S-99d50b1 — hitting a villager (a swing at a hostile one, nativeAct 'fight') harms only in Hardcore; Classic tires like Family. */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';

type Mode = 'family' | 'classic' | 'hardcore';
function setup(mode: Mode) {
  const g = createGame({ seed: 42, mapId: 'moontrail' });
  const st = g.state;
  st.familyMode = mode === 'family';
  st.parental.hardcoreUnlocked = mode === 'hardcore';
  const n = st.npcs.find((x) => x.role === 'hunter')!;
  n.hostile = true;
  n.x = st.player.position.x + 1;
  n.z = st.player.position.z;
  st.nearNativeId = n.id;
  return { g, st, n };
}

describe('S-99d50b1 native harm is Hardcore only', () => {
  for (const mode of ['family', 'classic'] as const) {
    it(`${mode}: a swing and nativeAct fight leave the villager whole; the player tires`, () => {
      const { g, st, n } = setup(mode);
      const hp = n.hp;
      g.command({ type: 'hotbar', slot: 0 });
      g.command({ type: 'action' });
      expect(n.hp).toBe(hp);
      expect(st.vitals.fatigue).toBeGreaterThan(0);
      const f = st.vitals.fatigue;
      g.command({ type: 'nativeAct', act: 'fight' });
      expect(n.hp).toBe(hp);
      expect(st.vitals.fatigue).toBeGreaterThan(f);
      expect(st.npcs.includes(n)).toBe(true);
    });
  }

  it('hardcore: the same swing and fight take hp (as before)', () => {
    const { g, st, n } = setup('hardcore');
    const hp = n.hp;
    g.command({ type: 'nativeAct', act: 'fight' });
    expect(n.hp).toBeLessThan(hp);
    expect(st.vitals.fatigue).toBe(0);
  });
});

/* S-efd818c — an angry villager at arm's length: hp only in Hardcore; Family and Classic tire. */
describe('S-efd818c angry villager vs the player', () => {
  for (const mode of ['family', 'classic', 'hardcore'] as const) {
    it(`${mode}: ${mode === 'hardcore' ? 'loses hp' : 'tires, hp stays'}`, () => {
      const { g, st, n } = setup(mode);
      n.x = st.player.position.x + 0.3;
      const hp = st.vitals.hp;
      for (let i = 0; i < 10; i++) {
        n.hostile = true;
        n.x = st.player.position.x + 0.3;
        n.z = st.player.position.z;
        g.tick(0.1);
      }
      if (mode === 'hardcore') expect(st.vitals.hp).toBeLessThan(hp);
      else {
        expect(st.vitals.hp).toBe(hp);
        expect(st.vitals.fatigue).toBeGreaterThan(0);
      }
    });
  }
});
