/**
 * WORLD W139 V1-WOOD-EDGE — a forest edge round each named wood (client/src/render/world2/v1-woodland.ts, pure, on a
 * real v1 world): plants only along the open sides of its border cells, out toward the meadow; more on the sunny (+z)
 * side; bushes, low plants and young trees of the wood's own kind; none on the trail or by the camp; same input → the
 * same plants.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { noteV1Tree, resetV1Trees } from '../client/src/render/world2/v1-countryside-env.ts';
import { V1_EDGE, V1_HEART_KIND, V1_WOODLAND, v1Hearts, v1WoodEdge, v1WoodTrails, v1Woodlands } from '../client/src/render/world2/v1-woodland.ts';

const st = createGame({ seed: 42, worldV: 1 } as never).state;
afterEach(() => { resetV1Trees(st); v1Hearts.length = 0; });

describe('W139 v1 wood edge', () => {
  it('no named wood: no edge', () => {
    resetV1Trees(st);
    expect(v1WoodEdge(st)).toEqual([]);
  });

  it('round a named wood: on the open sides, outward, the sunny side fuller, of the wood’s kind, off its trail', () => {
    resetV1Trees(st);
    const c = createHeightContext(st.seed, st.mapId, 1);
    const ux = c.camp.x - c.lake.x, uz = c.camp.z - c.lake.z, ul = Math.hypot(ux, uz) || 1;
    const cx = c.camp.x + (ux / ul) * 230, cz = c.camp.z + (uz / ul) * 230; // clear of the villages, so the wood is named
    for (let x = -45; x <= 45; x += 4) for (let z = -45; z <= 45; z += 4) noteV1Tree(cx + x, cz + z);
    const w = v1Woodlands(st).find((q) => q.id)!;
    expect(w).toBeTruthy();
    v1Hearts.push({ id: w.id, x: w.x, z: w.z, scale: 3, cleared: 0, kind: 'PineTree_1.glb' });
    const plants = v1WoodEdge(st);
    expect(plants.length).toBeGreaterThan(40);
    const G = V1_WOODLAND.gridM;
    const own = new Set(w.cells.map((q) => `${Math.round(q.x / G)},${Math.round(q.z / G)}`));
    const cellOf = (x: number, z: number) => w.cells.reduce((b, q) => (Math.hypot(q.x - x, q.z - z) < Math.hypot(b.x - x, b.z - z) ? q : b));
    let north = 0, south = 0;
    for (const p of plants) {
      expect(p.wood).toBe(w.id);
      // its cell is a border cell, and the plant sits toward an open side
      const q = cellOf(p.x, p.z);
      expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeLessThanOrEqual(G * Math.hypot(V1_EDGE.outer + 0.24, 0.9)); // the band reach + its ragged shift and spread
      const i = Math.round(q.x / G), j = Math.round(q.z / G);
      const open = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => !own.has(`${i + a!},${j + b!}`));
      expect(open.length).toBeGreaterThan(0);
      if (p.z > q.z + 0.1 * G) south++;
      if (p.z < q.z - 0.1 * G) north++;
      expect(['Bush_1', 'Plant_2', 'young'].some((k) => (k === 'young' ? p.want === V1_HEART_KIND[w.name![1]] : p.want.test(`${k}.glb`)))).toBe(true);
    }
    // a square wood: as many open north as south cells, the south (+z) ones fuller
    expect(south).toBeGreaterThan(north);
    // off the trail into it
    for (const t of v1WoodTrails(st)) for (const p of plants) for (let k = 1; k < t.pts.length; k++) {
      const a = t.pts[k - 1]!, b = t.pts[k]!, dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz;
      const s = L2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / L2)) : 0;
      expect(Math.hypot(p.x - a.x - s * dx, p.z - a.z - s * dz)).toBeGreaterThanOrEqual(t.width / 2 + V1_EDGE.pathM - 1e-6);
    }
    expect(v1WoodEdge(st)).toBe(plants); // memo
  });
});
