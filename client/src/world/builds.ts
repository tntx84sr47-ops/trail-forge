import * as THREE from 'three';
import type { PlacedBuild } from '@shared/index.ts';
import type { BuildId, BuildMat } from '../data/buildables';
import { BUILDABLES } from '../data/buildables';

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

  sync(builds: PlacedBuild[], wardOn: boolean, camp: { x: number; y: number; z: number }, radius: number) {
    for (const b of builds) {
      let m = this.meshes.get(b.uid);
      if (!m) {
        const def = BUILDABLES.find((x) => x.id === b.id)!;
        const mesh = new THREE.Mesh(
          new THREE.BoxGeometry(...def.size),
          new THREE.MeshStandardMaterial({ color: MATS[b.mat], roughness: 0.85 }),
        );
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        m = mesh;
        this.meshes.set(b.uid, m);
        this.group.add(m);
      }
      const def = BUILDABLES.find((x) => x.id === b.id)!;
      m.position.set(b.x, b.y + def.size[1] / 2, b.z);
      m.rotation.y = b.rot;
      if (b.id === 'door' && b.open) m.rotation.y = b.rot + Math.PI / 2;
    }
    this.wardRing.visible = wardOn;
    this.wardRing.position.set(camp.x, camp.y + 0.08, camp.z);
    this.wardRing.geometry.dispose();
    this.wardRing.geometry = new THREE.RingGeometry(radius - 0.4, radius, 64);
  }
}
