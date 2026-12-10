/* Owner 2026-12-10: the family horse must not run at the player's heels. It trails a few metres behind and settles at a
   distance, it does not walk up to the player, and it still catches up when left far behind. */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { AA_HORSE, ensureHorseAa } from '../shared/horse-aa.ts';

function setup(dist: number) {
  const g = createGame({ seed: 21 });
  const h = g.state.horses.find((x) => x.tamed)!;
  ensureHorseAa(h);
  h.follow = 'follow';
  h.summoned = true;
  h.mounted = false;
  g.state.player.mounted = false;
  h.x = g.state.player.position.x + dist;
  h.z = g.state.player.position.z;
  h.y = g.heightAt(h.x, h.z);
  const gap = () => Math.hypot(h.x - g.state.player.position.x, h.z - g.state.player.position.z);
  return { g, h, gap };
}

describe('horse follow distance', () => {
  it('the trailing distance is a few metres, not under the feet', () => {
    expect(AA_HORSE.followStop).toBeGreaterThanOrEqual(6);
    expect(AA_HORSE.followStart).toBeGreaterThan(AA_HORSE.followStop);
  });
  it('left far behind, it catches up and settles about followStop metres away (never closer)', () => {
    const { g, gap } = setup(25);
    let min = Infinity;
    for (let i = 0; i < 400; i++) {
      g.tick(0.05);
      min = Math.min(min, gap());
    }
    expect(gap()).toBeLessThan(AA_HORSE.followStart + 0.5);
    expect(gap()).toBeGreaterThan(AA_HORSE.followStop - 0.5);
    expect(min).toBeGreaterThan(AA_HORSE.followStop - 0.5);
  });
  it('a horse that is already close does not walk up to the player', () => {
    const { g, h, gap } = setup(3);
    const x0 = h.x;
    for (let i = 0; i < 100; i++) g.tick(0.05);
    expect(Math.abs(h.x - x0)).toBeLessThan(0.05);
    expect(gap()).toBeGreaterThan(2.5);
  });
  it('while the player walks away it follows behind and stays well clear of him', () => {
    const { g, gap } = setup(6);
    let min = Infinity;
    for (let i = 0; i < 400; i++) {
      g.state.player.position.x -= 0.15; // walking away at 3 m/s
      g.tick(0.05);
      min = Math.min(min, gap());
    }
    expect(min).toBeGreaterThan(5.5);
    expect(gap()).toBeLessThan(AA_HORSE.followStart + 1.5);
  });
});
