import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildTreeArt } from './gfx/tree-art';
import type { Species } from './gfx/tree-art-data.mjs';
import { forestLookActive, lookTreeParts, whenForestAtlas } from './forest-look'; // ==== GROK:forest ====

/** LEAD (owner 2026-12-10: integrate everything ChatGPT made): the branched tree art (gfx/tree-art.ts: trunk + branches + crown clumps, palm fronds) replaces the
 *  Quaternius tree templates of the forest (pine, birch, common/oak, palm). Same instancing, same wind material, same impostors, same colliders and placement:
 *  the art tree is scaled to the height of the model it replaces and merged into one vertex-coloured geometry. Rocks, plants and bushes keep their models.
 *  Off with ?trees=glb. */
export const treeArtOn = (): boolean => typeof location === 'undefined' || new URLSearchParams(location.search).get('trees') !== 'glb';

const SPECIES: [RegExp, Species][] = [[/PineTree/i, 'pine'], [/BirchTree/i, 'birch'], [/CommonTree/i, 'oak'], [/PalmTree/i, 'palm']];
const cache = new Map<string, { geo: THREE.BufferGeometry; mat: THREE.Material }[]>();

export async function artTreeParts(url: string, glb: { geo: THREE.BufferGeometry; mat: THREE.Material }[]): Promise<{ geo: THREE.BufferGeometry; mat: THREE.Material }[]> {
  if (!treeArtOn()) return glb;
  const hit = SPECIES.find(([re]) => re.test(url));
  if (!hit || !glb.length) return glb;
  const look = forestLookActive(); // ==== GROK:forest ==== Medium+ phone path; Low / software stay on the blobs
  const key = `${url}|${look ? 'look' : 'art'}`;
  const cached = cache.get(key);
  if (cached) return cached;
  try {
    let seed = 7;
    for (const ch of url) seed = (seed * 31 + ch.charCodeAt(0)) | 0;
    const n = Math.abs(seed) % 9973 + 1;
    if (look) {
      await whenForestAtlas(); // ==== GROK:forest ==== photo atlas before the impostor bake
      const built = lookTreeParts(url, glb, n); // ==== GROK:forest ====
      if (built) {
        cache.set(key, built);
        return built;
      }
    }
    const art = buildTreeArt(hit[1], 'mature', n, 'near');
    const merged = mergeGeometries([art.bark, art.foliage], false);
    art.bark.dispose(); art.foliage.dispose();
    if (!merged) return glb;
    glb[0]!.geo.computeBoundingBox();
    const gh = Math.max(0.5, glb[0]!.geo.boundingBox!.max.y);
    const f = gh / Math.max(0.5, art.height);
    merged.scale(f, f, f);
    merged.computeBoundingBox(); merged.computeBoundingSphere();
    const out = [{ geo: merged, mat: glb[0]!.mat }];
    cache.set(key, out);
    return out;
  } catch (e) {
    console.warn('tree art', String(e));
    return glb;
  }
}
