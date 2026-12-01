import * as THREE from 'three';
import type { PlacedBuild } from '@shared/index.ts';
import type { BuildId, BuildMat } from '../data/buildables';
import { BUILDABLES } from '../data/buildables';
import { BUILD_DRAW_DIST, BUILD_DRAW_MAX } from './lod.ts';
import { createNativeBuildingMesh } from './village-meshes.ts';
import { loadModelKit, modelKitReady } from '../render/models.ts';

const MATS: Record<BuildMat, number> = {
  wood: 0x8b5a3c,
  stone: 0x8a8a88,
  metal: 0x6a7380,
};

export class BuildView {
  readonly group = new THREE.Group();
  readonly ghost = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.45, color: 0x7dba6a }),
  );
  private meshes = new Map<string, THREE.Object3D>();
  private wardRing: THREE.Mesh;

  constructor() {
    void loadModelKit();
    this.ghost.visible = false;
    this.group.add(this.ghost);
    this.wardRing = new THREE.Mesh(
      new THREE.RingGeometry(17.5, 18, 64),
      new THREE.MeshBasicMaterial({ color: 0x7dba6a, transparent: true, opacity: 0.35, side: THREE.DoubleSide }),
    );
    this.wardRing.rotation.x = -Math.PI / 2;
    this.wardRing.visible = false;
    this.group.add(this.wardRing);
  }

  setGhost(id: BuildId | null, x: number, y: number, z: number, rot: number, ok: boolean, mat: BuildMat) {
    if (!id) {
      this.ghost.visible = false;
      return;
    }
    const def = BUILDABLES.find((b) => b.id === id)!;
    this.ghost.geometry.dispose();
    this.ghost.geometry = new THREE.BoxGeometry(...def.size);
    (this.ghost.material as THREE.MeshStandardMaterial).color.set(ok ? 0x7dba6a : 0xd9544d);
    this.ghost.position.set(x, y + def.size[1] / 2, z);
    this.ghost.rotation.y = rot;
    this.ghost.visible = true;
    void mat;
  }

  private drop(id: string, m: THREE.Object3D) {
    this.group.remove(m);
    if (!m.userData.sharedGeometry) {
      m.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.isMesh) mesh.geometry?.dispose();
      });
    }
    this.meshes.delete(id);
  }

  sync(
    builds: PlacedBuild[],
    wardOn: boolean,
    camp: { x: number; y: number; z: number },
    radius: number,
    focus?: { x: number; z: number },
  ) {
    const fx = focus?.x ?? camp.x;
    const fz = focus?.z ?? camp.z;
    const near = builds
      .map((b) => ({ b, d: Math.hypot(b.x - fx, b.z - fz) }))
      .filter((x) => x.d < BUILD_DRAW_DIST)
      .sort((a, b) => a.d - b.d)
      .slice(0, BUILD_DRAW_MAX);
    const keep = new Set(near.map((x) => x.b.uid));
    for (const { b } of near) {
      let m = this.meshes.get(b.uid);
      if (m && (m.userData.stage !== b.stage || (m.userData.fallback && modelKitReady()))) {
        this.drop(b.uid, m);
        m = undefined;
      }
      if (!m) {
        const def = BUILDABLES.find((x) => x.id === b.id)!;
        if (b.native && b.villageBuildingType) {
          m = createNativeBuildingMesh(b.villageBuildingType, b.uid, b.stage, b.mat);
        } else {
          const mesh = new THREE.Mesh(
            new THREE.BoxGeometry(...def.size),
            new THREE.MeshStandardMaterial({ color: MATS[b.mat], roughness: 0.85 }),
          );
          mesh.castShadow = false;
          mesh.receiveShadow = true;
          m = mesh;
        }
        m.userData.stage = b.stage;
        m.traverse((o) => {
          const mesh = o as THREE.Mesh;
          if (mesh.isMesh) {
            mesh.castShadow = true;
            mesh.receiveShadow = true;
          }
        });
        this.meshes.set(b.uid, m);
        this.group.add(m);
      }
      const def = BUILDABLES.find((x) => x.id === b.id)!;
      const lift = b.native && b.villageBuildingType ? 0 : def.size[1] / 2;
      m.position.set(b.x, b.y + lift, b.z);
      m.rotation.y = b.rot;
      if (b.id === 'door' && b.open) m.rotation.y = b.rot + Math.PI / 2;
      m.visible = true;
    }
    for (const [id, m] of this.meshes) {
      if (!keep.has(id)) this.drop(id, m);
    }
    this.wardRing.visible = wardOn;
    this.wardRing.position.set(camp.x, camp.y + 0.08, camp.z);
    this.wardRing.geometry.dispose();
    this.wardRing.geometry = new THREE.RingGeometry(radius - 0.4, radius, 64);
  }
}
