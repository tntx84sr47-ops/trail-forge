/**
 * WORLD WQ3 H3a — breeding and foals (shared/world/horse-breed.ts): an own adult mare and stallion in the same stable
 * breed; the foal is rolled once (same result on every reload and for the same day), born after the gestation next to
 * its mother, inherits bounded traits (breed range, mostly parental coat), never trained skills; relatives, seniors,
 * a resting mare, a pregnant mare and poorly kept horses are refused; a foal cannot be ridden; all of it is saved.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { DAY_SEC } from '../shared/building.ts';
import { applySaveBlob, decodeSaveCode, serializeState } from '../shared/save.ts';
import { ARCHETYPES, horseIdentity } from '../shared/world/horse-life.ts';
import { BREED, breedBlock, horsesRelated, pregnancyOf, rollFoal } from '../shared/world/horse-breed.ts';
import { stables, stallPos } from '../shared/world/stables.ts';

type G = ReturnType<typeof createGame>;
const toasts = (g: G) => g.drainEvents().flatMap((e) => (e.type === 'toast' ? [e.key] : []));

function setup() {
  const g = createGame({ seed: 5, worldV: 1, mapId: 'moontrail' } as never);
  g.tick(0.1);
  const [a, b] = g.state.horses.filter((h) => !h.tamed);
  const s = stables(g.state)[0]!;
  const me = g.state.activeId;
  let i = 0;
  for (const [h, sex] of [[a!, 'mare'], [b!, 'stallion']] as const) {
    h.tamed = true;
    const st = stallPos(s, i++);
    h.x = st.x;
    h.z = st.z;
    const id = horseIdentity(g.state, h);
    Object.assign(id, { sex, owner: me, herd: null, born: -60, stable: s.id, sire: undefined, dam: undefined });
    id.care = { water: 100, groom: 100, rest: 100 };
    h.hunger = h.maxHunger ?? 100;
  }
  g.tick(0.1);
  toasts(g);
  return { g, mare: a!, sire: b!, s };
}
function days(g: G, n: number) {
  for (let t = 0; t < n * DAY_SEC; t += 0.5) g.tick(0.5);
}

describe('WQ3 H3a breeding', () => {
  it('a mare and a stallion in the same stable have a foal after the gestation; it is yours and stabled', () => {
    const { g, mare, sire, s } = setup();
    expect(breedBlock(g.state, mare, sire)).toBeNull();
    expect(g.command({ type: 'horseBreed', mare: mare.id, sire: sire.id })).toBe(true);
    expect(toasts(g)).toContain('toast.horse_breed_start');
    const p = pregnancyOf(g.state, mare.id)!;
    expect(p).toBeTruthy();
    const n0 = g.state.horses.length;
    days(g, BREED.gestationDays - 0.5);
    expect(g.state.horses.length).toBe(n0);
    days(g, 1);
    expect(g.state.horses.length).toBe(n0 + 1);
    expect(toasts(g)).toContain('toast.horse_foal');
    const foal = g.state.horses[g.state.horses.length - 1]!;
    const id = horseIdentity(g.state, foal);
    expect(id.dam).toBe(mare.id);
    expect(id.sire).toBe(sire.id);
    expect(id.owner).toBe(g.state.activeId);
    expect(id.stable).toBe(s.id);
    expect(foal.tamed).toBe(true);
    expect(pregnancyOf(g.state, mare.id)).toBeUndefined();
    // the trained skills of the parents are not passed on
    expect(g.state.horseLife!.train?.[foal.id]?.speed ?? 0).toBe(0);
  });

  it('the foal is rolled once: same parents and day give the same foal; traits stay in the breed range', () => {
    const { g, mare, sire } = setup();
    const m = horseIdentity(g.state, mare), s = horseIdentity(g.state, sire);
    const a = rollFoal(g.state, m, s, 3, 'f1');
    const b = rollFoal(g.state, m, s, 3, 'f1');
    expect(a).toEqual(b);
    const coats = new Map<string, number>();
    for (let d = 0; d < 200; d++) {
      const f = rollFoal(g.state, m, s, d, 'f');
      const A = ARCHETYPES[f.arch];
      expect([m.arch, s.arch]).toContain(f.arch);
      expect(f.height).toBeGreaterThanOrEqual(A.height[0]);
      expect(f.height).toBeLessThanOrEqual(A.height[1]);
      expect(f.build).toBeGreaterThanOrEqual(0);
      expect(f.build).toBeLessThanOrEqual(1);
      coats.set(f.coat, (coats.get(f.coat) ?? 0) + 1);
    }
    const parental = (coats.get(m.coat) ?? 0) + (m.coat === s.coat ? 0 : coats.get(s.coat) ?? 0);
    expect(parental / 200).toBeGreaterThan(0.8);
    // saved mid-pregnancy and loaded: the same foal is born
    g.command({ type: 'horseBreed', mare: mare.id, sire: sire.id });
    const rolled = pregnancyOf(g.state, mare.id)!.foal;
    const g2 = createGame({ seed: 5, worldV: 1, mapId: 'moontrail' } as never);
    applySaveBlob(g2.state, JSON.parse(decodeSaveCode(serializeState(g.state))));
    expect(pregnancyOf(g2.state, mare.id)!.foal).toEqual(rolled);
  });

  it('refused: same sex, relatives, too young or senior, other stable, low care, resting mare', () => {
    const { g, mare, sire, s } = setup();
    const m = horseIdentity(g.state, mare), st = horseIdentity(g.state, sire);
    st.sex = 'mare';
    expect(breedBlock(g.state, mare, sire)).toBe('sex');
    st.sex = 'stallion';
    st.dam = mare.id;
    expect(horsesRelated(g.state, mare.id, sire.id)).toBe(true);
    expect(breedBlock(g.state, mare, sire)).toBe('related');
    st.dam = undefined;
    m.born = Math.floor(g.state.simTime / DAY_SEC) - 5; // half a year old
    expect(breedBlock(g.state, mare, sire)).toBe('age');
    m.born = -200; // 20 years: retired
    expect(breedBlock(g.state, mare, sire)).toBe('age');
    m.born = -60;
    st.stable = 'stable:elsewhere';
    expect(breedBlock(g.state, mare, sire)).toBe('stable');
    st.stable = s.id;
    m.care.water = 10;
    expect(breedBlock(g.state, mare, sire)).toBe('care');
    m.care.water = 100;
    g.state.horseLife!.bred = { [mare.id]: g.state.simTime / DAY_SEC - 1 };
    expect(breedBlock(g.state, mare, sire)).toBe('rest');
    expect(g.command({ type: 'horseBreed', mare: mare.id, sire: sire.id })).toBe(false);
    expect(toasts(g)).toContain('toast.horse_breed_rest');
  });

  it('a foal cannot be ridden', () => {
    const { g, mare, sire } = setup();
    g.command({ type: 'horseBreed', mare: mare.id, sire: sire.id });
    days(g, BREED.gestationDays + 0.5);
    const foal = g.state.horses[g.state.horses.length - 1]!;
    foal.mounted = true;
    g.state.player.mounted = true;
    toasts(g);
    g.tick(0.1);
    expect(foal.mounted).toBe(false);
    expect(g.state.player.mounted).toBe(false);
    expect(toasts(g)).toContain('toast.horse_foal_young');
  });
});
