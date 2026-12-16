/**
 * WORLD W141 V1-GIANT-PLAQUE — the carved plaque by each old giant (client/src/render/world2/v1-giant-glade.ts, pure): its
 * rows by the giant's kind and a round-ten age (RU with the kind's gender), the age fixed by the seed; the plaque stands
 * across the trail's end from the log, off the way to the seat, its front turned back along the trail.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { noteV1Tree, resetV1Trees } from '../client/src/render/world2/v1-countryside-env.ts';
import { v1Hearts, v1WoodTrails, v1Woodlands } from '../client/src/render/world2/v1-woodland.ts';
import { V1_GLADE, plaqueAge, plaqueRows, v1Glades } from '../client/src/render/world2/v1-giant-glade.ts';

const st = createGame({ seed: 42, worldV: 1 } as never).state;
afterEach(() => { resetV1Trees(st); v1Hearts.length = 0; });

describe('W141 v1 giant plaque', () => {
  it('rows by kind, RU gender, ages in round tens within each kind, fixed by seed', () => {
    expect(plaqueRows('CommonTree_3.glb', 300)).toEqual({ ru: ['Старый дуб', 'ему около 300 лет'], en: ['Old oak', 'about 300 years old'] });
    expect(plaqueRows('BirchTree_2.glb', 90).ru).toEqual(['Старая берёза', 'ей около 90 лет']);
    expect(plaqueRows('PineTree_1.glb', 210).en).toEqual(['Old pine', 'about 210 years old']);
    expect(plaqueRows('Bush.glb', 120).ru[0]).toBe('Старое дерево');
    const bounds: [string, number, number][] = [['CommonTree_1.glb', 250, 400], ['BirchTree_1.glb', 80, 120], ['PineTree_1.glb', 150, 300]];
    for (const [kind, lo, hi] of bounds) {
      const ages = new Set<number>();
      for (let i = 0; i < 40; i++) {
        const a = plaqueAge(7, `wood:${i}`, kind);
        expect(a % 10).toBe(0);
        expect(a).toBeGreaterThanOrEqual(lo);
        expect(a).toBeLessThanOrEqual(hi);
        expect(plaqueAge(7, `wood:${i}`, kind)).toBe(a);
        ages.add(a);
      }
      expect(ages.size).toBeGreaterThan(3); // not one age for every giant
    }
  });

  it('the plaque stands across the trail end from the log, facing back along the trail', () => {
    resetV1Trees(st);
    const c = createHeightContext(st.seed, st.mapId, 1);
    const ux = c.camp.x - c.lake.x, uz = c.camp.z - c.lake.z, ul = Math.hypot(ux, uz) || 1;
    const cx = c.camp.x + (ux / ul) * 230, cz = c.camp.z + (uz / ul) * 230;
    for (let x = -45; x <= 45; x += 4) for (let z = -45; z <= 45; z += 4) noteV1Tree(cx + x, cz + z);
    const w = v1Woodlands(st).find((q) => q.id)!;
    v1Hearts.push({ id: w.id, x: w.x, z: w.z, scale: 3, cleared: 0, kind: 'CommonTree_2.glb' });
    const [t] = v1WoodTrails(st);
    const g = v1Glades(st)[0]!, p = g.plaque, end = t!.pts[t!.pts.length - 1]!;
    expect(p.rows.en[0]).toBe('Old oak');
    expect(p.rows.ru[1]).toBe(`ему около ${p.age} лет`);
    // beside the end, on the other side from the log (and so off the walk to the seat)
    const d = Math.hypot(p.x - end.x, p.z - end.z);
    expect(d).toBeGreaterThan(V1_GLADE.plaqueSide - 0.01);
    expect(d).toBeLessThan(V1_GLADE.plaqueSide + 0.5);
    const side = (q: { x: number; z: number }) => (q.x - end.x) * (g.giant.z - end.z) - (q.z - end.z) * (g.giant.x - end.x);
    expect(Math.sign(side(p))).toBe(-Math.sign(side(g.log)));
    expect(Math.hypot(p.x - g.log.x, p.z - g.log.z)).toBeGreaterThan(2.5);
    // the board runs square to its face; the face points back along the trail (toward the way in)
    expect(Math.hypot(p.face.x, p.face.z)).toBeCloseTo(1, 9);
    expect(p.dir.x * p.face.x + p.dir.z * p.face.z).toBeCloseTo(0, 9);
    const back = { x: end.x - g.giant.x, z: end.z - g.giant.z }, bl = Math.hypot(back.x, back.z);
    expect((p.face.x * back.x + p.face.z * back.z) / bl).toBeGreaterThan(0.7);
  });
});
