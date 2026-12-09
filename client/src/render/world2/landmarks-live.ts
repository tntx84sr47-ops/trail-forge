import * as THREE from 'three';
import type { Game } from '@shared/types.ts';
import { findsOn, regionFinds } from '@shared/world/region-packs.ts';
import { landmarkGeometry, type LandmarkArt } from '../gfx/landmark-art';
import { roadsideCtx } from './roadside-mesh';
import worldMap from '../../../../data/world-map.json';

/** LEAD (owner 2026-12-09: ChatGPT's art must be in the game): the scenic landmarks of landmark-art.ts (stone arch, mossy boulder, fallen giant, spring cairn)
 *  stand 6 m beside the region finds of a Moontrail world, so a child who follows a find marker also meets something to look at. Visual only (no collision,
 *  no new location, nothing saved). One vertex-coloured mesh each, shown within SHOW_M of the player (a handful at a time), no shadow casting. Off with ?landmarks=0. */
const KINDS: LandmarkArt[] = ['stone-arch', 'mossy-boulder', 'fallen-giant', 'spring-cairn'];
export const LANDMARK_SHOW_M = 220;
const OFFSET_M = 6;
export const landmarksOn = (): boolean => typeof location === 'undefined' || new URLSearchParams(location.search).get('landmarks') !== '0';

export class LandmarksView {
  readonly group = new THREE.Group();
  readonly stats = { total: 0, shown: 0 };
  private built = new Map<string, THREE.Mesh>();
  private sig = '';
  private geoms = new Map<string, THREE.BufferGeometry>();
  private mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94 });
  private on = landmarksOn();

  constructor() {
    this.group.name = 'landmarks-live';
    if (typeof window !== 'undefined') (window as unknown as { __tfLandmarks?: unknown }).__tfLandmarks = this.stats;
  }

  private geo(kind: LandmarkArt): THREE.BufferGeometry {
    let g = this.geoms.get(kind);
    if (!g) { g = landmarkGeometry(kind, true); this.geoms.set(kind, g); }
    return g;
  }

  update(game: Game): void {
    if (!this.on) return;
    const st = game.state;
    const c = findsOn(st) ? roadsideCtx(game) : null;
    const sig = c ? `${st.seed}|${st.mapId}|${st.terrainDelta?.rev ?? 0}` : 'none';
    if (sig !== this.sig) {
      this.sig = sig;
      for (const m of this.built.values()) m.removeFromParent();
      this.built.clear();
      if (c) {
        for (const f of regionFinds(c)) {
          let h = 0;
          for (const ch of f.id) h = (h * 31 + ch.charCodeAt(0)) | 0;
          h >>>= 0;
          const kind = KINDS[h % KINDS.length]!;
          const a = ((h >>> 3) % 628) / 100;
          const x = f.x + Math.cos(a) * OFFSET_M, z = f.z + Math.sin(a) * OFFSET_M;
          const m = new THREE.Mesh(this.geo(kind), this.mat);
          m.position.set(x, game.heightAt(x, z) - 0.08, z);
          m.rotation.y = a + Math.PI / 2;
          m.castShadow = false; m.receiveShadow = true; m.raycast = () => undefined;
          m.visible = false;
          this.built.set(f.id, m);
          this.group.add(m);
        }
      }
      if (c) { // the eight dungeon entrances get a stone arch 9 m beside them (the way in is already marked; the arch says "something old is here")
        for (const d of (worldMap as unknown as { dungeonEntrances?: { id: string; x: number; z: number }[] }).dungeonEntrances ?? []) {
          let h = 0;
          for (const ch of d.id) h = (h * 31 + ch.charCodeAt(0)) | 0;
          const a = (((h >>> 0) >>> 3) % 628) / 100;
          const x = d.x + Math.cos(a) * 9, z = d.z + Math.sin(a) * 9;
          const m = new THREE.Mesh(this.geo('stone-arch'), this.mat);
          m.position.set(x, game.heightAt(x, z) - 0.08, z);
          m.rotation.y = a + Math.PI / 2;
          m.castShadow = false; m.receiveShadow = true; m.raycast = () => undefined; m.visible = false;
          this.built.set('dungeon:' + d.id, m);
          this.group.add(m);
        }
      }
      this.stats.total = this.built.size;
    }
    const p = st.player.position;
    let shown = 0;
    for (const m of this.built.values()) {
      const v = Math.hypot(m.position.x - p.x, m.position.z - p.z) <= LANDMARK_SHOW_M;
      m.visible = v;
      if (v) shown++;
    }
    this.stats.shown = shown;
  }
}
