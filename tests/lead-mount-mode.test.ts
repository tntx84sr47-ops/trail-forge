import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { mountMode, BAR_RANGE, RIDE_RANGE } from '../shared/mount-mode.ts';

// Live-game finding 2026-12-09: with a tamed horse the old prompt never showed, and the bar hides when the horse is home or far.
function setup(opts: { summoned: boolean; dist: number; bond?: number }) {
  const g = createGame({ seed: 11 });
  const h = g.state.horses[0]!;
  h.tamed = true; h.summoned = opts.summoned; (h as { bondXp?: number }).bondXp = opts.bond ?? 0;
  const p = g.state.player.position; h.x = p.x + opts.dist; h.z = p.z; h.y = p.y;
  return { g, h };
}
describe('Mount / Call button rule', () => {
  it('a horse that is home (not summoned) can always be called, from any distance', () => {
    for (const d of [1, 20, 500]) expect(mountMode(setup({ summoned: false, dist: d }).g.state)).toBe('call');
  });
  it('a summoned horse next to you: one tap Mount', () => {
    expect(mountMode(setup({ summoned: true, dist: RIDE_RANGE - 0.5 }).g.state)).toBe('ride');
  });
  it('4..14 m: nothing extra, the folded bar chip is there', () => {
    expect(mountMode(setup({ summoned: true, dist: (RIDE_RANGE + BAR_RANGE) / 2 }).g.state)).toBe('hide');
  });
  it('beyond the bar range: Call inside the whistle range, nothing beyond it; bond lengthens the whistle', () => {
    expect(mountMode(setup({ summoned: true, dist: 100 }).g.state)).toBe('call');
    expect(mountMode(setup({ summoned: true, dist: 200 }).g.state)).toBe('hide');
    expect(mountMode(setup({ summoned: true, dist: 200, bond: 300 }).g.state)).toBe('call');
  });
  it('riding: a Dismount button (the bar alone was not obvious)', () => {
    const { g } = setup({ summoned: true, dist: 1 });
    g.state.player.mounted = true;
    expect(mountMode(g.state)).toBe('dismount');
  });
  it('no tamed horse: nothing', () => {
    const g = createGame({ seed: 11 });
    for (const h of g.state.horses) h.tamed = false;
    expect(mountMode(g.state)).toBe('hide');
  });
  it('the Call command really brings a home horse beside you', () => {
    const { g, h } = setup({ summoned: false, dist: 300 });
    g.command({ type: 'callHorse' });
    expect(h.summoned).toBe(true);
    const p = g.state.player.position;
    expect(Math.hypot(h.x - p.x, h.z - p.z)).toBeLessThan(10);
  });
});
