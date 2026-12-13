/** Items lying on the ground after a gather hit (state.drops): tossed out of the node, then a bobbing pile to walk over. */
import * as THREE from 'three';
import type { GameState } from '../../../shared/types.ts';
import { markPile, unmarkPile } from '../combat/pile-owner'; // ==== COMBAT ==== S-03cb5b1 another member's boss pile: dimmer + owner tag
import { gradeBoxMat, lootGlow, updateLootGlow } from './loot-glow.ts'; // ==== ITEMS ==== GFX-4 loot glow
import { dropGrade } from './loot-glow-model.ts'; // ==== ITEMS ==== GFX-4

const GEO = {
  log: new THREE.CylinderGeometry(0.13, 0.13, 0.75, 8).rotateZ(Math.PI / 2),
  rock: new THREE.IcosahedronGeometry(0.22, 0),
  tuft: new THREE.ConeGeometry(0.16, 0.45, 6),
  box: new THREE.BoxGeometry(0.3, 0.3, 0.3),
};
const MAT = {
  wood: new THREE.MeshLambertMaterial({ color: 0x8a5a2b }),
  stone: new THREE.MeshLambertMaterial({ color: 0x8d9296 }),
  fiber: new THREE.MeshLambertMaterial({ color: 0x7fb34a }),
  other: new THREE.MeshLambertMaterial({ color: 0xd9b24c }),
};

function pile(item: string, grade = -1): THREE.Group { // ==== ITEMS ==== GFX-4: grade of the unique item, -1 = plain pile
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
  } else add(GEO.box, grade >= 0 ? gradeBoxMat(grade) : MAT.other, 0, 0.2, 0); // ==== ITEMS ==== GFX-4 a unique item's box in its grade colour
  for (const o of lootGlow(grade)) g.add(o); // ==== ITEMS ==== GFX-4 grade-coloured ring (+ light beam for Superior+)
  return g;
}

const TMP = new THREE.Vector3(); // ITEMS I-B1

export class DropRender {
  private readonly views = new Map<string, THREE.Group>();
  private readonly scene: THREE.Scene;
  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }
  update(state: GameState, time: number): void {
    const list = state.drops ?? [];
    updateLootGlow(time); // ==== ITEMS ==== GFX-4 beams breathe
    const live = new Set<string>();
    for (const d of list) {
      live.add(d.id);
      let v = this.views.get(d.id);
      if (!v) {
        v = pile(d.item, dropGrade(d)); // ==== ITEMS ==== GFX-4
        this.scene.add(v);
        this.views.set(d.id, v);
      }
      markPile(v, d, state); // ==== COMBAT ==== S-03cb5b1
      const pd = d as typeof d & { vx?: number; rest?: boolean };
      if (pd.vx !== undefined) {
        // ITEMS I-B1: physical drop — the shared sim (server-authoritative) owns the position; ease toward it between snapshots
        const far = Math.hypot(v.position.x - d.x, v.position.y - d.y, v.position.z - d.z) > 3 || d.t < 0.05;
        if (far) v.position.set(d.x, d.y, d.z);
        else v.position.lerp(TMP.set(d.x, d.y + (pd.rest ? Math.sin(time * 3 + d.x) * 0.04 : 0), d.z), 0.5);
        v.rotation.y = pd.rest ? time * 0.6 + d.z : v.rotation.y + 0.25;
        v.scale.setScalar(1);
        continue;
      }
      const k = Math.min(1, d.t / 0.5);
      const arc = Math.sin(k * Math.PI) * 1.4;
      v.position.set(d.fx + (d.x - d.fx) * k, d.fy + (d.y - d.fy) * k + arc + (k >= 1 ? Math.sin(time * 3 + d.x) * 0.04 : 0), d.fz + (d.z - d.fz) * k);
      v.rotation.y = k < 1 ? k * 6 : time * 0.6 + d.z;
      v.scale.setScalar(k < 1 ? 0.6 + 0.4 * k : 1);
    }
    for (const [id, v] of this.views)
      if (!live.has(id)) {
        unmarkPile(v); // ==== COMBAT ==== S-03cb5b1
        this.scene.remove(v);
        this.views.delete(id);
      }
  }
}
