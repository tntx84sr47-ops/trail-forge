/**
 * WORLD W134 V1-WOOD-TRAILS — the trails into the family woods (client/src/render/world2/v1-woodland.ts, pure, on the
 * real moontrail ground): none before the giants exist; one per giant away from the footpaths, ending just short of
 * it, trail-width; a far giant beyond a near one branches off the near one's trail; same input → the same trails.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { createHeightContext } from '../shared/terrain.ts';
import { V1_TRAILS, v1Hearts, v1WoodTrails } from '../client/src/render/world2/v1-woodland.ts';

const c = createHeightContext(42, 'moontrail', 1);
const st = { seed: 42, mapId: 'moontrail', camp: { x: c.camp.x, y: 0, z: c.camp.z }, villages: [] } as never;
const heart = (id: string, x: number, z: number) => ({ id, x, z, scale: 3, cleared: 0, kind: 'PineTree_1.glb' });
afterEach(() => { v1Hearts.length = 0; });

describe('W134 v1 wood trails', () => {
  it('no giants yet: no trails', () => {
    v1Hearts.length = 0;
    expect(v1WoodTrails(st)).toEqual([]);
  });

  it('a trail to each giant, ending just short of it; a farther giant branches off the nearer trail', () => {
    // two giants on dry ground in a line out from the camp (away from the lake)
    const ux = c.camp.x - c.lake.x, uz = c.camp.z - c.lake.z, ul = Math.hypot(ux, uz) || 1;
    const near = { x: c.camp.x + (ux / ul) * 140, z: c.camp.z + (uz / ul) * 140 };
    const far = { x: c.camp.x + (ux / ul) * 260 + (uz / ul) * 60, z: c.camp.z + (uz / ul) * 260 - (ux / ul) * 60 };
    v1Hearts.push(heart('wood:Far', far.x, far.z), heart('wood:Near', near.x, near.z));
    const trails = v1WoodTrails(st);
    expect(trails.length).toBe(2);
    expect(trails[0]!.id).toBe('trail-wood:Near'); // nearest first
    for (const t of trails) {
      expect(t.width).toBe(V1_TRAILS.width);
      const h = t.id.endsWith('Near') ? near : far, end = t.pts[t.pts.length - 1]!;
      expect(Math.hypot(end.x - h.x, end.z - h.z)).toBeLessThan(V1_TRAILS.stopM + 3);
    }
    // the far trail starts on the near one, not back at the camp
    const nearPts = trails[0]!.pts, a = trails[1]!.pts[0]!;
    expect(Math.min(...nearPts.map((p) => Math.hypot(p.x - a.x, p.z - a.z)))).toBeLessThan(1);
    expect(v1WoodTrails(st)).toBe(trails); // memo: the same trails
  });
});
