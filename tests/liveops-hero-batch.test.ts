/* LIVEOPS HERO-BATCH (W10-HIGH-DRAWS, docs/perf/W10-HIGH-DRAWS-2026-12-13.md): the ChatGPT hero art hides the legacy body
   and hair, but main.ts keepRigBatched baked the hero AFTER attachHeroArt, so the hidden 11.6k legacy triangles sat in the
   hero's rig batch, collapsed and still drawn in the main and shadow passes every frame. attachHeroArt now flags exactly
   the meshes the art hid (visible before the mount, hidden after) noRigBatch; gear hidden for its own reasons is untouched.
   Source checks only (root tests have no three). */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const src = readFileSync('client/src/actors/hero-art-live.ts', 'utf8');
const fn = src.slice(src.indexOf('export function attachHeroArt'), src.indexOf('export function syncHeroArt'));

describe('LIVEOPS hero art keeps the hidden legacy body out of the rig batch', () => {
  it('snapshots the visible meshes before mounting the head and body', () => {
    const snap = fn.indexOf('rig.root.traverseVisible((m) => { if ((m as THREE.Mesh).isMesh) shownBefore.push(m); }); // ==== LIVEOPS ====');
    expect(snap).toBeGreaterThan(0);
    expect(fn.indexOf('mountHead(rig.root, look)')).toBeGreaterThan(snap);
    expect(fn.indexOf('mountHeroFullBody(')).toBeGreaterThan(snap);
  });
  it('flags only the ones the art hid, before the rig is returned', () => {
    const flag = fn.indexOf('for (const m of shownBefore) {');
    expect(flag).toBeGreaterThan(fn.indexOf('mountHeroFullBody('));
    expect(fn.slice(flag, fn.indexOf('\n', flag))).toContain('m.userData.noRigBatch = true; } // ==== LIVEOPS ====');
    expect(fn.lastIndexOf('return rig;')).toBeGreaterThan(flag);
  });
  it('rig-batch still honours noRigBatch', () => {
    expect(readFileSync('client/src/render/world2/rig-batch.ts', 'utf8')).toMatch(/if \(m\.userData\.noRigBatch \|\| own\(m, 'onBeforeRender'\)\) return false;/);
  });
});
