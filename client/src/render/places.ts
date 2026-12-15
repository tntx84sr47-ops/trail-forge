/**
 * GFX-PLACES (LIVEOPS, placement in landmarks-model.ts, art in landmarks-art.ts): the named optional discoveries get
 * their own small landmark on v2 worlds of their map. One merged, vertex-coloured, flat-shaded mesh per landmark (one
 * shared material), drawn only within REACH of the camera and frustum-culled otherwise: 0–2 draws in practice. Parts sit
 * on the ground under them, on posts up from the lake bed, or on a deck over the water. ?places=0 off.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Game } from '@shared/types.ts';
import { createHeightContext } from '@shared/terrain.ts';
import { waterAt } from '@shared/world/water.ts';
import { piers } from '@shared/world/docks.ts';
import { fieldLayout, insideField } from './fields-model.ts';
import { millSite } from './windmill-model.ts';
import { findsOn, regionFinds } from '@shared/world/region-packs.ts';
import worldMap from '../../../data/world-map.json';

import { placeParts } from './places-art.ts';
import { leadLandmarkKeep, placesOn, placeSpots, type PlaceEnv, type PlaceSpot } from './places-model.ts';

/** Drawn within this many metres of the camera (small ones only closer: they are a few pixels beyond). */
export const REACH = 170;
export const REACH_SMALL = 90;
const SMALL = new Set(['fern_circle', 'pebbles', 'view_bench']);

export class Places {
  /** For specs (window.__tfPlaces). */
  readonly info = { spots: [] as PlaceSpot[], hidden: false, shown: 0 };
  private readonly group = new THREE.Group();
  private readonly mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9, metalness: 0, side: THREE.DoubleSide });
  private meshes: THREE.Mesh[] = [];
  private on: boolean;
  private key = '';

  constructor(scene: THREE.Scene, search: string) {
    this.on = placesOn(search);
    this.group.name = 'tf-places';
    if (this.on) {
      scene.add(this.group);
      (window as unknown as { __tfPlaces?: unknown }).__tfPlaces = this.info;
    }
  }

  update(game: Game, cam: THREE.Vector3): void {
    if (!this.on) return;
    const st = game.state;
    const key = `${st.seed}|${st.mapId}|${st.worldV ?? 1}`;
    if (key !== this.key) {
      this.key = key;
      this.build(game);
    }
    let shown = 0;
    for (const m of this.meshes) {
      m.visible = !this.info.hidden && Math.hypot(m.position.x - cam.x, m.position.z - cam.z) < (SMALL.has(m.userData.art as string) ? REACH_SMALL : REACH);
      if (m.visible) shown++;
    }
    this.info.shown = shown;
  }

  private build(game: Game): void {
    for (const m of this.meshes) { m.geometry.dispose(); m.removeFromParent(); }
    this.meshes = [];
    this.info.spots = [];
    const st = game.state;
    if (st.worldV !== 2) return;
    const c = createHeightContext(st.seed, st.mapId, 2);
    const w = c.world2;
    if (!w) return;
    const wet = (x: number, z: number) => waterAt(c, x, z, 1.3);
    const env: PlaceEnv = {
      heightAt: (x, z) => w.heightAt(x, z), roadAt: (x, z) => w.roadAt(x, z), water: (x, z) => wet(x, z).kind !== 'dry',
      villages: w.villages, poi: w.poi, lake: c.lake, piers: piers(st, c) ?? [],
    };
    env.keep = findsOn(st) ? leadLandmarkKeep(regionFinds(c), (worldMap as unknown as { dungeonEntrances?: { id: string; x: number; z: number }[] }).dungeonEntrances ?? []) : [];
    // GFX-FIELDS: keep the Meadow crops clear (the same layout fields.ts draws)
    const mill = st.mapId === 'moontrail' ? millSite(env) : null;
    const fields = mill || st.mapId === 'moontrail' ? fieldLayout({ ...env, regionAt: (x, z) => w.regionAt(x, z) }, st.seed, mill) : [];
    env.blocked = (x, z) => (!!mill && Math.hypot(x - mill.x, z - mill.z) < 14) || fields.some((f) => insideField(f, x, z, 1));
    this.info.spots = placeSpots(env, st.mapId);
    const g = (x: number, z: number) => game.heightAt(x, z);
    for (const s of this.info.spots) {
      const parts = placeParts(s.art, s.reach, s.id);
      const cy = Math.cos(s.yaw), sy = Math.sin(s.yaw);
      const base = g(s.x, s.z);
      const surf = s.water ? wet(s.water.x + Math.sin(s.yaw) * 2, s.water.z + Math.cos(s.yaw) * 2) : null;
      const deckY = Math.max(surf && surf.kind !== 'dry' ? surf.surface + 0.45 : -Infinity, base + 0.2);
      const geos: THREE.BufferGeometry[] = [];
      for (const p of parts) {
        // local (x, z) turned by yaw: +z points along (sin yaw, cos yaw)
        const wx = s.x + p.x * cy + p.z * sy, wz = s.z - p.x * sy + p.z * cy;
        let y: number;
        if (p.sit === 'deck') y = deckY;
        else if (p.sit === 'top') {
          const h = wet(wx, wz);
          y = Math.max(g(wx, wz), h.kind !== 'dry' ? h.surface : -Infinity) + (p.top ?? 0);
        } else y = g(wx, wz) - 0.03;
        const m = new THREE.Matrix4().makeRotationY(s.yaw).setPosition(wx - s.x, y - base, wz - s.z);
        geos.push(p.g.clone().applyMatrix4(m));
        p.g.dispose();
      }
      const merged = mergeGeometries(geos, false);
      for (const q of geos) q.dispose();
      if (!merged) continue;
      merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, this.mat);
      mesh.name = `tf-place-${s.id}`;
      mesh.userData.art = s.art;
      mesh.position.set(s.x, base, s.z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.raycast = () => undefined;
      this.group.add(mesh);
      this.meshes.push(mesh);
    }
  }
}
