/* S-0c499a1 — gentle worlds: an angry villager calms down when the player keeps away; a one-time line says so. */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { CALM_AFTER_S, CALM_FAR_M, CALMED_KEY, WALK_AWAY_KEY } from '../shared/combat/villager-calm.ts';

type Mode = 'family' | 'classic' | 'hardcore';
function setup(mode: Mode) {
  const g = createGame({ seed: 42, mapId: 'moontrail' });
  const st = g.state;
  st.familyMode = mode === 'family';
  st.parental.hardcoreUnlocked = mode === 'hardcore';
  const n = st.npcs.find((x) => x.role === 'hunter')!;
  n.hostile = true;
  n.mood = 'raid';
  const toasts: string[] = [];
  const run = (sec: number, keep?: () => void) => {
    for (let t = 0; t < sec; t += 0.1) {
      keep?.();
      g.tick(0.1);
      for (const e of g.drainEvents()) if (e.type === 'toast') toasts.push(e.key);
    }
  };
  return { st, n, toasts, run };
}

describe('S-0c499a1 villagers calm down when you walk away', () => {
  for (const mode of ['family', 'classic'] as const) {
    it(`${mode}: reached → one line; kept far for ${CALM_AFTER_S}s → calm, home`, () => {
      const { st, n, toasts, run } = setup(mode);
      n.x = st.player.position.x + 1;
      n.z = st.player.position.z;
      run(1);
      expect(toasts.filter((k) => k === WALK_AWAY_KEY).length).toBe(1);
      run(1);
      expect(toasts.filter((k) => k === WALK_AWAY_KEY).length).toBe(1); // once per world
      const far = () => {
        n.x = st.player.position.x + CALM_FAR_M + 4;
        n.z = st.player.position.z;
      };
      run(CALM_AFTER_S - 1, far);
      expect(n.hostile).toBe(true);
      run(1.5, far);
      expect(n.hostile).toBe(false);
      expect(toasts).toContain(CALMED_KEY);
      expect([n.tx, n.tz]).toEqual([n.homeX, n.homeZ]);
    });
  }

  it('coming back close restarts the count', () => {
    const { st, n, run } = setup('classic');
    const at = (d: number) => () => {
      n.x = st.player.position.x + d;
      n.z = st.player.position.z;
    };
    run(CALM_AFTER_S - 1, at(CALM_FAR_M + 4));
    run(0.3, at(5));
    run(CALM_AFTER_S - 1, at(CALM_FAR_M + 4));
    expect(n.hostile).toBe(true);
  });

  it('hardcore: they keep chasing, no line', () => {
    const { st, n, toasts, run } = setup('hardcore');
    run(CALM_AFTER_S + 2, () => {
      n.x = st.player.position.x + CALM_FAR_M + 4;
      n.z = st.player.position.z;
    });
    expect(n.hostile).toBe(true);
    expect(toasts).not.toContain(CALMED_KEY);
  });
});
