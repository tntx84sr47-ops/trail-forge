/* WORLD W93 ANIMAL-TRACKS: pure rules (client/src/render/world2/snow-tracks-model.ts imports no three). */
import { describe, expect, it } from 'vitest';
import animals from '../data/animals.json';
import { GAIT, TRACKS, gaitOf, startWalker, stepWalker } from '../client/src/render/world2/snow-tracks-model.ts';

describe('W93 animal tracks', () => {
  it('every land mammal of both maps has a track; birds, reptiles and fish have none', () => {
    const mammals = ['deer', 'boar', 'wolf', 'elk', 'fox', 'rabbit', 'raccoon', 'opossum', 'armadillo', 'otter', 'bobcat'];
    for (const k of mammals) expect(gaitOf(k), k).not.toBeNull();
    for (const k of ['bird', 'fish', 'crocodile', 'alligator', 'iguana', 'gecko', 'skink', 'heron', 'peacock', 'manatee']) expect(gaitOf(k), k).toBeNull();
    // every kind in the gait table is a real animal of some map
    const all = new Set([animals.moontrail, animals.florida].flatMap((m) => [...m.land, ...m.bird, ...m.water, ...m.shore]));
    for (const k of Object.keys(GAIT)) expect(all.has(k), k).toBe(true);
  });

  it('deer, elk and boar leave cloven slots; the predators and small mammals paw prints', () => {
    for (const k of ['deer', 'elk', 'boar']) expect(GAIT[k].kind).toBe('slot');
    for (const k of ['wolf', 'fox', 'rabbit', 'bobcat']) expect(GAIT[k].kind).toBe('paw');
  });

  it('sizes are true to the animal: an elk slot outsizes a deer, a wolf outsizes a fox, all smaller than a horse hoof', () => {
    const area = (k: string) => GAIT[k].size[0] * GAIT[k].size[1];
    expect(area('elk')).toBeGreaterThan(area('deer'));
    expect(area('wolf')).toBeGreaterThan(area('fox'));
    for (const k of Object.keys(GAIT)) expect(area(k)).toBeLessThan(TRACKS.hoof[0] * TRACKS.hoof[1]);
  });

  it('an animal lays prints at its own stride: a fox walking 10 m leaves about twice the prints of an elk', () => {
    const count = (k: string) => {
      const w = startWalker(0, 0);
      let n = 0;
      for (let z = 0.05; z <= 10; z += 0.05) if (stepWalker(w, 0, z, GAIT[k].kind, GAIT[k])) n++;
      return n;
    };
    expect(count('fox')).toBeGreaterThan(count('elk') * 1.6);
  });
});
