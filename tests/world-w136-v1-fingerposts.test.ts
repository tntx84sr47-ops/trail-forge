/**
 * WORLD W136 V1-FINGERPOSTS — where the family footpaths go (client/src/render/world2/v1-fingerposts.ts, pure, on a
 * real v1 world): one camp fingerpost with an arm per path out of the camp (each village, the lake), a one-arm sign at
 * each village's path exits naming the camp or the neighbour, distances rounded to 10 m, RU/EN text.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { v1Paths } from '../shared/world/v1-paths.ts';
import { signposts } from '../shared/travel.ts';
import { CAMP_NAME, V1_FINGERPOSTS, armText, v1Fingerposts } from '../client/src/render/world2/v1-fingerposts.ts';

const g = createGame({ seed: 42, worldV: 1 } as never);
const st = g.state;
const c = createHeightContext(st.seed, st.mapId, 1);
const paths = v1Paths(c, st.seed, st.villages.map((v) => ({ id: v.id, x: v.center.x, z: v.center.z, r: v.radius })));

describe('W136 v1 fingerposts', () => {
  it('the test world has villages and footpaths', () => { expect(st.villages.length).toBeGreaterThan(1); expect(paths.length).toBeGreaterThan(2); });
  const posts = v1Fingerposts(st);

  it('the camp fingerpost: an arm per path out of the camp, villages shortest first then the lake, pointing down each path', () => {
    const camp = posts.find((p) => p.id === 'post:camp')!;
    expect(camp).toBeTruthy();
    const fromCamp = paths.filter((p) => p.id.startsWith('camp-'));
    expect(camp.arms.length).toBe(Math.min(fromCamp.length, V1_FINGERPOSTS.maxArms));
    expect(Math.hypot(camp.x - st.camp.x, camp.z - st.camp.z)).toBeLessThan(25);
    const vill = camp.arms.filter((a) => a.to !== 'lake');
    for (let i = 1; i < vill.length; i++) expect(vill[i]!.m).toBeGreaterThanOrEqual(vill[i - 1]!.m);
    expect(camp.arms.findIndex((a) => a.to === 'lake')).toBeOneOf([-1, camp.arms.length - 1]);
    expect(vill.length).toBe(Math.min(st.villages.length, V1_FINGERPOSTS.maxArms)); // every village gets its arm first
    for (const a of camp.arms) {
      expect(Math.hypot(a.dir.x, a.dir.z)).toBeCloseTo(1, 6);
      expect(a.m % V1_FINGERPOSTS.roundM).toBe(0);
      const p = fromCamp.find((q) => q.id === (a.to === 'lake' ? 'camp-lake' : `camp-${a.to}`))!;
      expect(Math.abs(a.m - p.length)).toBeLessThanOrEqual(V1_FINGERPOSTS.roundM / 2 + 1e-6);
      // the arm points toward the path, not back over the camp
      const q = p.pts[Math.min(p.pts.length - 1, 6)]!;
      expect((q.x - camp.x) * a.dir.x + (q.z - camp.z) * a.dir.z).toBeGreaterThan(0);
    }
    if (camp.arms.some((a) => a.to !== 'lake')) {
      const a = camp.arms.find((x) => x.to !== 'lake')!, v = st.villages.find((x) => x.id === a.to)!;
      expect(a.name).toEqual([v.name.ru, v.name.en]);
    }
  });

  it('each village: a sign just outside it per path, pointing away from it, naming the far end', () => {
    for (const v of st.villages) {
      const own = posts.filter((p) => p.id.startsWith(`post:${v.id}:`));
      const n = paths.filter((p) => p.id === `camp-${v.id}` || (p.id.startsWith('side-') && p.id.slice(5).split('~').includes(v.id))).length;
      expect(own.reduce((k, p) => k + p.arms.length, 0)).toBe(n); // two exits side by side share a post
      for (let i = 0; i < own.length; i++) for (let j = i + 1; j < own.length; j++) {
        expect(Math.hypot(own[i]!.x - own[j]!.x, own[i]!.z - own[j]!.z)).toBeGreaterThanOrEqual(V1_FINGERPOSTS.mergeM);
      }
      for (const p of own) {
        const d = Math.hypot(p.x - v.center.x, p.z - v.center.z);
        expect(d).toBeGreaterThan(v.radius);
        expect(d).toBeLessThan(v.radius + 20);
        for (const a of p.arms) {
          expect(a.dir.x * (p.x - v.center.x) + a.dir.z * (p.z - v.center.z)).toBeGreaterThan(0); // away from the village
          if (a.to === 'camp') expect(a.name).toEqual(CAMP_NAME);
          else expect(a.name[1]).toBe(st.villages.find((x) => x.id === a.to)!.name.en);
        }
      }
    }
  });

  it('the board text by language; the same world gives the same posts', () => {
    expect(armText({ name: ['Озёрная', 'Lakeside'], m: 120 }, false)).toBe('Lakeside 120 m');
    expect(armText({ name: ['Озёрная', 'Lakeside'], m: 120 }, true)).toBe('Озёрная 120 м');
    expect(v1Fingerposts(st)).toBe(posts);
  });

  it('no post stands in a fast-travel signpost', () => {
    for (const p of posts) for (const t of signposts(st)) expect(Math.hypot(p.x - t.x, p.z - t.z)).toBeGreaterThanOrEqual(V1_FINGERPOSTS.clearM);
  });
});
