/**
 * B1 stage 2b C2 — ground things of the mob layer: spider webs / slug slime patches and Murk nests (with the burn
 * progress). State-driven (host and guest replica alike). Two instanced meshes: 2 draw calls at most.
 */
import * as THREE from 'three';
import type { GameState } from '../../../shared/types.ts';
import { spawnProvider } from '../../../shared/combat/spawn-provider.ts';
import { NEST_BURN_SEC } from '../../../shared/combat/nests.ts';

const MAX_PATCH = 12;
const MAX_NEST = 8;
const NONE = [] as const;
const EMBER = new THREE.Color(0xffa040);
const NEST_VIEW_R = 70;

export class FieldRender {
  readonly patches: THREE.InstancedMesh;
  readonly nests: THREE.InstancedMesh;
  private readonly tmp = new THREE.Object3D();
  private readonly col = new THREE.Color();
  private readonly heightAt: (x: number, z: number) => number;
  private t = 0;

  constructor(parent: THREE.Object3D, heightAt: (x: number, z: number) => number) {
    this.heightAt = heightAt;
    const disc = new THREE.CircleGeometry(1.5, 18);
    disc.rotateX(-Math.PI / 2);
    this.patches = new THREE.InstancedMesh(disc, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45, depthWrite: false }), MAX_PATCH);
    const mound = new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
    mound.scale(1.3, 0.7, 1.3);
    this.nests = new THREE.InstancedMesh(mound, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, emissive: 0x1a0f24, emissiveIntensity: 0.8 }), MAX_NEST);
    for (const m of [this.patches, this.nests]) {
      m.count = 0;
      m.frustumCulled = false;
      parent.add(m);
    }
    this.patches.name = 'b1-patches';
    this.nests.name = 'b1-nests';
  }

  update(state: GameState, dt: number): void {
    this.t += dt;
    // Audit B: no per-frame slice / closure / Color — loop over the first MAX_PATCH webs in place.
    const all = (state.combat as unknown as { webs?: { x: number; z: number; kind: string; t: number }[] } | undefined)?.webs ?? NONE;
    const nWebs = Math.min(all.length, MAX_PATCH);
    for (let i = 0; i < nWebs; i++) {
      const w = all[i]!;
      this.tmp.position.set(w.x, this.heightAt(w.x, w.z) + 0.04, w.z);
      this.tmp.scale.setScalar(Math.min(1, w.t / 1.5 + 0.3));
      this.tmp.rotation.set(0, 0, 0);
      this.tmp.updateMatrix();
      this.patches.setMatrixAt(i, this.tmp.matrix);
      this.patches.setColorAt(i, this.col.setHex(w.kind === 'web' ? 0xe8eef2 : w.kind === 'net' ? 0x9a7b4f : 0x7fa65a)); // CQ2-e2 net: hemp rope brown
    }
    this.patches.count = nWebs;
    this.patches.visible = nWebs > 0;
    this.patches.instanceMatrix.needsUpdate = true;
    if (this.patches.instanceColor) this.patches.instanceColor.needsUpdate = true;

    const me = state.player?.position;
    const recs = (state.combat as unknown as { nests?: Record<string, { b: number }> } | undefined)?.nests ?? {};
    let n = 0;
    for (const nest of me ? spawnProvider().nests(state) : []) {
      if (n >= MAX_NEST || Math.hypot(nest.x - me!.x, nest.z - me!.z) > NEST_VIEW_R) continue;
      const b = recs[nest.id]?.b ?? 0;
      const burnt = b >= NEST_BURN_SEC;
      const q = b / NEST_BURN_SEC;
      this.tmp.position.set(nest.x, this.heightAt(nest.x, nest.z) - (burnt ? 0.2 : 0), nest.z);
      this.tmp.scale.setScalar(burnt ? 0.7 : 1 + Math.sin(this.t * 2 + n) * 0.03);
      this.tmp.updateMatrix();
      this.nests.setMatrixAt(n, this.tmp.matrix);
      // Dark violet pulse; glowing amber while it burns; grey ash once burnt.
      this.nests.setColorAt(n, burnt ? this.col.setHex(0xa59a90) : this.col.setHex(0x2d1f3a).lerp(EMBER, q));
      n++;
    }
    this.nests.count = n;
    this.nests.visible = n > 0;
    this.nests.instanceMatrix.needsUpdate = true;
    if (this.nests.instanceColor) this.nests.instanceColor.needsUpdate = true;
  }

  dispose(): void {
    for (const m of [this.patches, this.nests]) {
      m.removeFromParent();
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
      m.dispose();
    }
  }
}
