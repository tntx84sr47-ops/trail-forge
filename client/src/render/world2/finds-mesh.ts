/**
 * T-33 T33a — the region finds (shared/world/region-packs.ts) marked in the world: a short wooden stake with a bright
 * cloth ribbon at every find the family has not claimed yet, so a child can spot one from the path. Two instanced
 * meshes for the whole world (2 draw calls); a claimed find's stake goes away. v1 / Florida: nothing.
 */
import * as THREE from 'three';
import type { Game } from '@shared/types.ts';
import { findKey, findsOn, regionFinds } from '@shared/world/region-packs.ts';
import { roadsideCtx } from './roadside-mesh';
import { RegionPropsView } from './region-props-mesh';
import { LandmarksView } from './landmarks-live'; // ==== LEAD ==== scenic landmark art beside the finds
import { DungeonArtView } from './dungeon-art-live'; // ==== LEAD ==== dungeon kit in the live world (ART-INT-2)
import { LanternArtView } from './lantern-art-live'; // ==== LEAD ==== regional lanterns in the live world (ART-INT-3)

const MAX = 48;

export class FindsView {
  readonly group = new THREE.Group();
  readonly stats: { shown: number; spots: { id: string; x: number; z: number; action: string }[] } = { shown: 0, spots: [] };
  private sig = '';
  private stake = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.07, 1.7, 6).translate(0, 0.85, 0), new THREE.MeshStandardMaterial({ color: 0x7a5530, roughness: 0.95 }), MAX);
  private ribbon = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(0.62, 0.24).translate(0.32, 1.52, 0),
    new THREE.MeshStandardMaterial({ color: 0xe0612a, roughness: 0.8, side: THREE.DoubleSide, emissive: 0x401204 }),
    MAX,
  );
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private v = new THREE.Vector3();
  private one = new THREE.Vector3(1, 1, 1);
  private up = new THREE.Vector3(0, 1, 0);
  /** T33d: the region props ride along (drawn and culled near the player; no extra hook in main.ts). */
  readonly props = new RegionPropsView();
  private me = new THREE.Vector3();
  private landmarks = new LandmarksView(); // ==== LEAD ====
  private dungeonArt = new DungeonArtView(); // ==== LEAD ====
  private lanternArt = new LanternArtView(); // ==== LEAD ====

  constructor() {
    this.stake.name = 'finds-stakes';
    this.ribbon.name = 'finds-ribbons';
    this.stake.count = this.ribbon.count = 0;
    this.group.add(this.stake, this.ribbon, this.props.group, this.landmarks.group, this.dungeonArt.group, this.lanternArt.group); // ==== LEAD ==== landmarks + dungeon art + lanterns
    if (typeof window !== 'undefined') (window as unknown as { __tfRegionProps?: unknown }).__tfRegionProps = this.props.stats;
  }

  update(game: Game): void {
    const st = game.state;
    const pp = st.player.position;
    this.props.update(game, this.me.set(pp.x, pp.y, pp.z));
    this.landmarks.update(game); // ==== LEAD ====
    this.dungeonArt.update(game); // ==== LEAD ====
    this.lanternArt.update(game); // ==== LEAD ====
    const c = findsOn(st) ? roadsideCtx(game) : null;
    const known = st.discovered ?? [];
    const sig = c ? `${st.seed}|${st.mapId}|${known.length}|${st.terrainDelta?.rev ?? 0}` : 'none'; // W13: re-stake after an earthwork
    if (sig === this.sig) return;
    this.sig = sig;
    const spots = c ? regionFinds(c).filter((f) => !known.includes(findKey(f.id))).slice(0, MAX) : [];
    spots.forEach((f, i) => {
      const y = game.heightAt(f.x, f.z) - 0.05;
      // a fixed, per-find wind direction for the ribbon (no per-frame cost)
      let h = 0;
      for (const ch of f.id) h = (h * 31 + ch.charCodeAt(0)) | 0;
      this.q.setFromAxisAngle(this.up, ((h >>> 0) % 628) / 100);
      this.m.compose(this.v.set(f.x, y, f.z), this.q, this.one);
      this.stake.setMatrixAt(i, this.m);
      this.ribbon.setMatrixAt(i, this.m);
    });
    this.stake.count = this.ribbon.count = spots.length;
    this.stake.instanceMatrix.needsUpdate = this.ribbon.instanceMatrix.needsUpdate = true;
    this.stake.computeBoundingSphere();
    this.ribbon.computeBoundingSphere();
    this.stats.shown = spots.length;
    this.stats.spots = spots.map((f) => ({ id: f.id, x: f.x, z: f.z, action: f.action }));
  }
}
