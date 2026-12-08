// S-833d825: the reticle over a creature that is already calming is amber in Family / Classic (shared/combat/aim-target.ts).
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import { spawnMob } from '../shared/combat/mobs.ts';
import { spawnBoss } from '../shared/combat/bosses.ts';
import { aimCalming } from '../shared/combat/aim-target.ts';

function world(family: boolean) {
  const g = createGame({ seed: 5 });
  const st = g.state;
  st.familyMode = family;
  st.parental.hardcoreUnlocked = !family;
  const env = { events: [], heightAt: g.heightAt };
  const p = st.player.position;
  const m = spawnMob(st, 'touched_wolf', p.x + 200, p.z, env as never)!;
  const b = spawnBoss(st, 'boss_tinnik', p.x - 200, p.z, env as never)!;
  return { st, m, b };
}

describe('S-833d825 amber reticle over a calming creature', () => {
  it('Family: amber only once the calm bar started to go down, and not after it is calmed', () => {
    const { st, m, b } = world(true);
    expect(aimCalming(st, `mob:${m.uid}`)).toBe(false); // untouched: red as before
    m.bar = m.barMax - 1;
    expect(aimCalming(st, `mob:${m.uid}`)).toBe(true);
    m.bar = 0;
    expect(aimCalming(st, `mob:${m.uid}`)).toBe(false);
    b.bar = Math.round(b.barMax / 2);
    expect(aimCalming(st, `boss:${b.uid}`)).toBe(true);
    st.aimTargetId = `boss:${b.uid}`;
    expect(aimCalming(st)).toBe(true); // reads the live aim target by default
  });

  it('Hardcore: never amber (a hurt foe is still a foe); animals and no target: never amber', () => {
    const { st, m } = world(false);
    m.bar = m.barMax - 1;
    expect(aimCalming(st, `mob:${m.uid}`)).toBe(false);
    const f = world(true);
    expect(aimCalming(f.st, 'animal:a1')).toBe(false);
    expect(aimCalming(f.st, null)).toBe(false);
    expect(aimCalming(f.st, 'mob:nope')).toBe(false);
  });
});
