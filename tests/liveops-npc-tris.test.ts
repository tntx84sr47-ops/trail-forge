/* LIVEOPS NPC-TRIS (docs/perf/NPC-TRIS-2026-12-13.md): a villager's yard piles and domestic bowl/pail are hidden almost
   always, but rig-batch baked them into the villager's skinned batch, where a hidden part is only collapsed by a zero
   bone matrix — its ~3.3k triangles were still submitted every frame (8954 → 5694 per villager). They are flagged
   noRigBatch: hidden = not drawn at all, shown = its own single draw call. Source checks only (root tests have no three). */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const look = readFileSync('client/src/actors/npc-look.ts', 'utf8');
const batch = readFileSync('client/src/render/world2/rig-batch.ts', 'utf8');

describe('LIVEOPS villager props stay out of the rig batch', () => {
  it('rig-batch skips a mesh flagged noRigBatch', () => {
    expect(batch).toMatch(/if \(m\.userData\.noRigBatch \|\| own\(m, 'onBeforeRender'\)\) return false;/);
  });
  it('npc-look flags the yard piles and the bowl/pail before batchRig(g)', () => {
    const flag = look.indexOf('for (const pr of [...Object.values(yardProps), bowl, pail]) pr.userData.noRigBatch = true; // ==== LIVEOPS ====');
    expect(flag).toBeGreaterThan(0);
    expect(look.indexOf('batchRig(g);')).toBeGreaterThan(flag);
    for (const k of ["'npc-yard-' + kind", "'npc-domestic-'+kind"]) expect(look).toContain(k);
  });
});
