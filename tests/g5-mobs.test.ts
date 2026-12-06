import {describe,it,expect} from 'vitest';
import {MOB_IDS,CLIPS,recipe,telegraphSeconds,lod} from '../client/src/mobs/recipes';
import {creatureTriangles} from '../client/src/mobs/creature-view';
import manifest from '../data/art-manifest/mobs.json';
describe('G5 procedural mob recipes',()=>{
 it('all 22 unique IDs, manifests and clips',()=>{expect(MOB_IDS.length).toBe(22);expect(new Set(MOB_IDS).size).toBe(22);expect(manifest.mobs.map(m=>m.id)).toEqual([...MOB_IDS]);for(const m of manifest.mobs){expect(m.clips).toEqual([...CLIPS]);expect(m.budget.bones).toBe(0);}});
 it('geometry upper bound and finite parts',()=>{for(const id of MOB_IDS){const r=recipe(id);expect(creatureTriangles(id),id).toBeLessThanOrEqual(1500);for(const p of r.parts){for(const v of [p.x,p.y,p.z,p.w,p.h,p.d,p.rx,p.rz])expect(Number.isFinite(v)).toBe(true);expect(Math.min(p.w,p.h,p.d)).toBeGreaterThan(0);}}});
 it('telegraphs respect minimum time even at increased speed',()=>{for(const speed of [.25,1,3]){expect(telegraphSeconds('family',speed)).toBeGreaterThanOrEqual(1.2);expect(telegraphSeconds('hardcore',speed)).toBeGreaterThanOrEqual(.6);}});
 it('LOD thresholds',()=>{expect([0,40,40.01,80,80.01].map(lod)).toEqual([0,0,1,1,2]);});
});
