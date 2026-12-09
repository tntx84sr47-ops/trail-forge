import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { bondCallMax } from '../shared/horse-bond.ts';
import { HORSE_CALL_MAX } from '../shared/travel.ts';

// HORSE-2 stage 4c (LEAD): the whistle carries further with the bond.
describe('HORSE-2 whistle range by bond', () => {
  const horse = (xp: number) => { const g = createGame({ seed: 11 }); const h = g.state.horses[0]!; h.tamed = true; (h as { bondXp?: number }).bondXp = xp; return { g, h }; };
  it('160 m at bond 1, then x1.25, x1.5, x2', () => {
    expect([0, 300, 900, 2000].map((x) => bondCallMax(horse(x).h))).toEqual([160, 200, 240, 320].map((v) => Math.round(v * HORSE_CALL_MAX / 160)));
  });
  it('a bonded horse 200 m away answers the whistle, a new one does not', () => {
    for (const [xp, answers] of [[0, false], [300, true]] as const) {
      const { g, h } = horse(xp);
      h.summoned = true; const p = g.state.player.position; h.x = p.x + 200; h.z = p.z; h.y = p.y;
      g.command({ type: 'callHorse' });
      expect(Math.hypot(h.x - p.x, h.z - p.z) < 20).toBe(answers);
    }
  });
});
