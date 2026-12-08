// SQ1 (S-3fd4737): the child's squire spot behind the grown-up in a gentle boss fight (shared/combat/squire.ts).
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import { spawnBoss } from '../shared/combat/bosses.ts';
import { squireSpots, squireOf, atSquireSpot, SQUIRE_BACK } from '../shared/combat/squire.ts';

function fight(family = true) {
  const g = createGame({ seed: 5 });
  const st = g.state;
  st.familyMode = family;
  st.parental.hardcoreUnlocked = !family;
  g.addPlayer('kid', { profile: 'child', char: 'jacqueline' });
  const env = { events: [], heightAt: g.heightAt };
  const p = st.player.position;
  const b = spawnBoss(st, 'boss_tinnik', p.x + 10, p.z, env as never)!;
  const kid = st.slices.kid?.player.position ?? { x: 0, y: 0, z: 0 }; // a Hardcore world does not take a child at all
  kid.x = p.x - 3; kid.z = p.z + 4;
  return { g, st, b, p, kid };
}

describe('SQ1 squire spot', () => {
  it('a gentle boss fight: the child gets a spot 2.5 m behind the grown-up, on the side away from the boss', () => {
    const { st, b, p } = fight();
    const s = squireOf(st, 'kid')!;
    expect(s).toBeTruthy();
    expect(s.adult).toBe(st.activeId);
    expect(s.boss).toBe(b.uid);
    expect(Math.hypot(s.x - p.x, s.z - p.z)).toBeCloseTo(SQUIRE_BACK, 5);
    expect(Math.hypot(s.x - b.x, s.z - b.z)).toBeGreaterThan(Math.hypot(p.x - b.x, p.z - b.z)); // farther from the boss
    expect(squireOf(st, st.activeId)).toBeNull(); // the grown-up has no spot
  });

  it('at the spot: true only within 1.5 m', () => {
    const { st, kid } = fight();
    const s = squireOf(st, 'kid')!;
    expect(atSquireSpot(st, 'kid')).toBe(false);
    kid.x = s.x + 1; kid.z = s.z;
    expect(atSquireSpot(st, 'kid')).toBe(true);
  });

  it('no spot in Hardcore, with no boss up, after the boss is calmed, or when the child is far from the arena', () => {
    expect(squireSpots(fight(false).st)).toEqual([]);
    const h = fight();
    h.st.familyMode = false; h.st.parental.hardcoreUnlocked = true; // the world turns Hardcore with the child still in it
    expect(squireSpots(h.st)).toEqual([]);
    const a = fight();
    a.b.mode = 'calmed';
    expect(squireSpots(a.st)).toEqual([]);
    const c = fight();
    c.kid.x += 500;
    expect(squireSpots(c.st)).toEqual([]);
    const d = fight();
    d.st.combat!.bosses!.length = 0;
    expect(squireSpots(d.st)).toEqual([]);
  });

  it('an offline grown-up is not a squire target (sleeps, invulnerable)', () => {
    const { st } = fight();
    st.players[st.activeId] = { ...(st.players[st.activeId] ?? { id: st.activeId, profile: 'adult', char: 'hero', host: true }), online: false } as never;
    expect(squireOf(st, 'kid')).toBeNull();
  });
});
