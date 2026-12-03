/** Items lying on the ground after a gather hit (state.drops): tossed out of the node, then a bobbing pile to walk over. */
import * as THREE from 'three';
import type { GameState } from '../../../shared/types.ts';

const GEO = {
  log: new THREE.CylinderGeometry(0.13, 0.13, 0.75, 8).rotateZ(Math.PI / 2),
  rock: new THREE.IcosahedronGeometry(0.22, 0),
  tuft: new THREE.ConeGeometry(0.16, 0.45, 6),
  box: new THREE.BoxGeometry(0.3, 0.3, 0.3),
  ring: new THREE.RingGeometry(0.42, 0.52, 20).rotateX(-Math.PI / 2),
};
const MAT = {
  wood: new THREE.MeshLambertMaterial({ color: 0x8a5a2b }),
  stone: new THREE.MeshLambertMaterial({ color: 0x8d9296 }),
  fiber: new THREE.MeshLambertMaterial({ color: 0x7fb34a }),
  other: new THREE.MeshLambertMaterial({ color: 0xd9b24c }),
  ring: new THREE.MeshBasicMaterial({ color: 0xfff1b0, transparent: true, opacity: 0.55, depthWrite: false }),
};

function pile(item: string): THREE.Group {
  const g = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, ry = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    g.add(m);
  };
  if (item === 'wood' || item === 'planks' || item === 'log') {
    add(GEO.log, MAT.wood, 0, 0.14, 0, 0);
    add(GEO.log, MAT.wood, 0.05, 0.14, 0.28, 0.5);
    add(GEO.log, MAT.wood, 0, 0.36, 0.14, -0.3);
  } else if (item === 'stone' || item === 'flint' || item === 'ore' || item === 'iron_ore') {
    add(GEO.rock, MAT.stone, 0, 0.2, 0);
    add(GEO.rock, MAT.stone, 0.3, 0.15, 0.1);
    add(GEO.rock, MAT.stone, -0.1, 0.14, 0.3);
  } else if (item === 'fiber' || item === 'reed' || item === 'herb') {
    add(GEO.tuft, MAT.fiber, 0, 0.25, 0);
    add(GEO.tuft, MAT.fiber, 0.2, 0.22, 0.12);
    add(GEO.tuft, MAT.fiber, -0.15, 0.22, 0.15);
  } else add(GEO.box, MAT.other, 0, 0.2, 0);
  g.add(new THREE.Mesh(GEO.ring, MAT.ring));
  return g;
}

export class DropRender {
  private readonly views = new Map<string, THREE.Group>();
  private readonly scene: THREE.Scene;
  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }
  update(state: GameState, time: number): void {
    const list = state.drops ?? [];
    const live = new Set<string>();
    for (const d of list) {
      live.add(d.id);
      let v = this.views.get(d.id);
      if (!v) {
        v = pile(d.item);
        this.scene.add(v);
        this.views.set(d.id, v);
      }
      const k = Math.min(1, d.t / 0.5);
      const arc = Math.sin(k * Math.PI) * 1.4;
      v.position.set(d.fx + (d.x - d.fx) * k, d.fy + (d.y - d.fy) * k + arc + (k >= 1 ? Math.sin(time * 3 + d.x) * 0.04 : 0), d.fz + (d.z - d.fz) * k);
      v.rotation.y = k < 1 ? k * 6 : time * 0.6 + d.z;
      v.scale.setScalar(k < 1 ? 0.6 + 0.4 * k : 1);
    }
    for (const [id, v] of this.views)
      if (!live.has(id)) {
        this.scene.remove(v);
        this.views.delete(id);
      }
  }
}
