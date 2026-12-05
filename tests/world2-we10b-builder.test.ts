import { describe, it, expect } from 'vitest';
import { createHeightContext } from '../shared/terrain.ts';
import { bakeProject, emptyDelta, footprintProtection, type Footprint, type ProtectWorld } from '../shared/world/terrain-delta.ts';
import { tileRect } from '../shared/world/terrain-live.ts';
import { createGradedBuilder } from '../client/src/render/world2/terrain-builder.ts';
import { snapCentre, GRADED_BANDS } from '../client/src/render/world2/terrain-graded.ts';

const c = createHeightContext(42, 'moontrail', 2);
const base = c.heightAt;
const world: ProtectWorld = { model: c.world2!, heightAt: base, waterLevel: c.waterLevel, lake: c.lake, lakeRadius: c.lakeRadius, camp: c.camp };

function freeSite(): Footprint {
  for (let x = -600; x <= 600; x += 40)
    for (let z = -600; z <= 600; z += 40) {
      const p: Footprint = { x, z, yaw: 0.3, length: 20, width: 8, startY: base(x + 3, z + 9), grade: 0, crossfall: 0 };
      if (!footprintProtection(p, world)) return p;
    }
  throw new Error('no free site');
}

describe('WE10b client terrain builder (worker state, not wired)', () => {
  it('a delta rebuild at the same centre raises exactly the vertices in changed tiles and morphs from the shown grid', () => {
    const p = freeSite();
    const bands = GRADED_BANDS.low;
    const cx = snapCentre(p.x, bands);
    const cz = snapCentre(p.z, bands);
    const b = createGradedBuilder(c, 'low', 1100);
    const first = b.build(cx, cz).mesh;
    const shown = first.pos.slice();
    const d = bakeProject(base, emptyDelta(), { ...p, startY: p.startY + 3 }).delta;
    const keys = b.applyDelta(d)!;
    expect(keys.length).toBeGreaterThan(0);
    expect(b.applyDelta(d)).toBeNull(); // replay refused
    const c2 = b.centre()!;
    expect(c2).toEqual({ cx, cz });
    const { mesh, from } = b.build(c2.cx, c2.cz);
    // the morph starts from exactly what the page shows
    for (let v = 0; v < mesh.n * mesh.n; v++) expect(from![v]).toBe(shown[v * 3 + 1]);
    const rects = keys.map(tileRect);
    let changed = 0;
    for (let v = 0; v < mesh.n * mesh.n; v++) {
      const x = mesh.pos[v * 3]!;
      const z = mesh.pos[v * 3 + 2]!;
      const inTile = rects.some((r) => x >= r.x0 - 1 && x <= r.x1 + 1 && z >= r.z0 - 1 && z <= r.z1 + 1);
      if (!inTile) expect(mesh.pos[v * 3 + 1], `vertex ${v} outside`).toBe(shown[v * 3 + 1]);
      else if (mesh.pos[v * 3 + 1] !== shown[v * 3 + 1]) changed++;
    }
    expect(changed).toBeGreaterThan(0);
  });

  it('without a delta the builder gives the same grid as before (same heights)', () => {
    const b = createGradedBuilder(c, 'low', 1100);
    const m = b.build(0, 0).mesh;
    for (let v = 0; v < m.n * m.n; v += 97) expect(m.pos[v * 3 + 1]).toBeCloseTo(base(m.pos[v * 3]!, m.pos[v * 3 + 2]!), 4);
  });
});
