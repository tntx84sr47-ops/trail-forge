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

describe('S-3eb4dd5 the first amber explains itself once', () => {
  it('says the line the first time the aim is on a calming creature, then never again (stored per device)', async () => {
    const store: Record<string, string> = {};
    (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => (store[k] = v) };
    const { AmberHint, AMBER_HINT } = await import('../client/src/combat/aim-calm.ts');
    const { st, m } = world(true);
    const said: string[] = [];
    const say = (t: string) => said.push(t);
    const h = new AmberHint();
    st.aimTargetId = `mob:${m.uid}`;
    expect(h.update(st, false, say, false)).toBeNull(); // full bar: no amber, no line
    m.bar = m.barMax - 5;
    expect(h.update(st, false, say, true)).toBeNull(); // banner busy: waits
    expect(h.update(st, false, say, false)).toBe(AMBER_HINT[1]);
    expect(h.update(st, false, say, false)).toBeNull();
    expect(new AmberHint().update(st, true, say, false)).toBeNull(); // a new session on the same device: already told
    expect(said).toEqual([AMBER_HINT[1]]);
    delete (globalThis as { localStorage?: unknown }).localStorage;
  });
});

describe('S-9085f3c calm arc around the reticle', async () => {
  const { calmProgress } = await import('../client/src/combat/aim-calm.ts');
  it('fills 0..1 as the calm bar goes down; 0 when not calming, in Hardcore, or calmed', () => {
    const { st, m, b } = world(true);
    expect(calmProgress(st, `mob:${m.uid}`)).toBe(0);
    m.bar = m.barMax * 0.75;
    expect(calmProgress(st, `mob:${m.uid}`)).toBeCloseTo(0.25, 5);
    m.bar = m.barMax * 0.1;
    expect(calmProgress(st, `mob:${m.uid}`)).toBeCloseTo(0.9, 5);
    m.bar = 0;
    expect(calmProgress(st, `mob:${m.uid}`)).toBe(0);
    b.bar = b.barMax / 2;
    st.aimTargetId = `boss:${b.uid}`;
    expect(calmProgress(st)).toBeCloseTo(0.5, 5);
    const h = world(false);
    h.m.bar = h.m.barMax / 2;
    expect(calmProgress(h.st, `mob:${h.m.uid}`)).toBe(0);
  });
});
