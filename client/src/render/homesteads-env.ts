/**
 * GFX-HOMESTEADS: the ground rules every homestead lot keeps (pure, no three.js; shared by render/homesteads.ts and the
 * tests) — other lanes' things round the villages: the places and LEAD's landmarks, the Meadow fields and mill, piers,
 * stables, pastures, hitching rails, roadside sights, quest sites, region props, player builds and map POIs.
 */
import type { GameState } from '@shared/types.ts';
import { createHeightContext } from '@shared/terrain.ts';
import { waterAt } from '@shared/world/water.ts';
import { piers } from '@shared/world/docks.ts';
import { stables, STABLE } from '@shared/world/stables.ts';
import { pastureFence, PASTURE } from '@shared/world/pasture.ts';
import { rails } from '@shared/world/horse-hitch.ts';
import { roadsideSights } from '@shared/world/roadside.ts';
import { propsClear } from '@shared/world/region-props.ts';
import { SOLID_R } from '@shared/world/village-solids.ts';
import { questSitesV2 } from '@shared/quest-sites.ts';
import { findsOn, regionFinds } from '@shared/world/region-packs.ts';
import worldMap from '../../../data/world-map.json';
import { fieldLayout, insideField } from './fields-model.ts';
import { millSite } from './windmill-model.ts';
import { leadLandmarkKeep, placeSpots, PLACES, type PlaceEnv } from './places-model.ts';
import type { HomeEnv } from './homesteads-model.ts';

/** The ground rules every lot keeps (other lanes' things round the villages). */
export function homeEnv(st: GameState): HomeEnv | null {
  const c = createHeightContext(st.seed, st.mapId, 2);
  const w = c.world2;
  if (!w) return null;
  const wet = (x: number, z: number) => waterAt(c, x, z, 1.3).kind !== 'dry';
  const keep: { x: number; z: number; r: number }[] = [];
  // the places (GFX-PLACES) and LEAD's landmarks beside the finds
  const penv: PlaceEnv = { heightAt: (x, z) => w.heightAt(x, z), roadAt: (x, z) => w.roadAt(x, z), water: wet, villages: w.villages, poi: w.poi, lake: c.lake, piers: piers(st, c) ?? [] };
  penv.keep = findsOn(st) ? leadLandmarkKeep(regionFinds(c), (worldMap as unknown as { dungeonEntrances?: { id: string; x: number; z: number }[] }).dungeonEntrances ?? []) : [];
  keep.push(...penv.keep);
  const mill = st.mapId === 'moontrail' ? millSite(penv) : null;
  const fields = st.mapId === 'moontrail' ? fieldLayout({ ...penv, regionAt: (x, z) => w.regionAt(x, z) }, st.seed, mill) : [];
  penv.blocked = (x, z) => (!!mill && Math.hypot(x - mill.x, z - mill.z) < 14) || fields.some((f) => insideField(f, x, z, 1));
  for (const s of placeSpots(penv, st.mapId)) keep.push({ x: s.x, z: s.z, r: (PLACES.find((p) => p.id === s.id)?.foot ?? 3) + 1.5 });
  // piers (shore → moor, sampled), stables, pastures, rails, roadside sights, quest sites, region props, player builds
  for (const p of penv.piers ?? []) for (let t = 0; t <= 1; t += 0.2) keep.push({ x: p.shore.x + (p.moor.x - p.shore.x) * t, z: p.shore.z + (p.moor.z - p.shore.z) * t, r: 6 });
  for (const s of stables(st)) {
    keep.push({ x: s.x, z: s.z, r: Math.hypot(STABLE.w, STABLE.d) / 2 + 2.5 });
    const f = pastureFence(s, c);
    keep.push({ x: f.cx, z: f.cz, r: PASTURE.r + 2 });
  }
  for (const r of rails(st)) keep.push({ x: r.x, z: r.z, r: 3 });
  for (const s of roadsideSights(c)) keep.push({ x: s.x, z: s.z, r: 3.5 });
  for (const q of questSitesV2(st.seed, st.mapId)) keep.push({ x: q.x, z: q.z, r: Math.max(6, q.radius * 0.6) });
  for (const p of propsClear(st, c)) keep.push({ x: p.x, z: p.z, r: 1.8 });
  for (const b of st.builds ?? []) keep.push({ x: b.x, z: b.z, r: 3 });
  for (const q of w.poi) if (q.kind !== 'discovery' && !w.villages.some((v) => v.id === q.id)) keep.push({ x: q.x, z: q.z, r: (q.radius ?? 8) * 0.6 });
  return {
    heightAt: (x, z) => w.heightAt(x, z),
    road: (x, z) => !!w.roadAt(x, z),
    water: wet,
    blocked: penv.blocked,
    roads: w.roads,
    keep,
    villages: st.villages.map((v) => ({
      id: v.id, x: v.center.x, z: v.center.z, radius: v.radius,
      buildings: v.buildings.map((b) => ({ x: b.x, z: b.z, r: SOLID_R[b.type] ?? 1.6 })),
    })),
  };
}
