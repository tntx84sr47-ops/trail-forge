/**
 * WORLD W-C1 — felled trees (state.logs, shared/world/logs.ts): a trunk with its crown that tips over from the stump,
 * then lies, rolls and floats where the shared sim (server-authoritative) puts it. Eases toward the state between
 * snapshots; a jump of more than 3 m snaps.
 */
import * as THREE from 'three';
import type { GameState } from '../../../shared/types.ts';
import type { FelledLog } from '../../../shared/world/logs.ts';
import { forestFelledLog } from '../render/forest-look'; // ==== GROK:forest ====

const BARK = new THREE.MeshLambertMaterial({ color: 0x6a4a34 });
const CUT = new THREE.MeshLambertMaterial({ color: 0xd8b07a });
const LEAF = new THREE.MeshLambertMaterial({ color: 0x3f6b33 });
const UP = new THREE.Vector3(0, 1, 0);
const AX = new THREE.Vector3();
const Q = new THREE.Quaternion();
const QR = new THREE.Quaternion();
const POS = new THREE.Vector3();

function makeLog(l: FelledLog): THREE.Group {
  const looked = forestFelledLog(l); // ==== GROK:forest ==== photo bark log + real leaves
  if (looked) return looked;
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(l.r * 0.7, l.r, l.len, 8), BARK);
  g.add(trunk);
  // the fresh cut at the butt end (local -y)
  const cut = new THREE.Mesh(new THREE.CircleGeometry(l.r * 0.98, 10).rotateX(Math.PI / 2), CUT);
  cut.position.y = -l.len / 2 - 0.005;
  g.add(cut);
  const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(l.len * 0.26, 1), LEAF);
  crown.position.y = l.len / 2 - l.len * 0.05;
  crown.scale.set(1, 1.25, 1);
  g.add(crown);
  g.userData.crown = crown;
  return g;
}

export class LogRender {
  private readonly views = new Map<string, THREE.Group>();
  private readonly scene: THREE.Scene;
  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  update(state: GameState): void {
    const live = new Set<string>();
    for (const l of state.logs ?? []) {
      live.add(l.id);
      let v = this.views.get(l.id);
      const fresh = !v;
      if (!v) {
        v = makeLog(l);
        this.scene.add(v);
        this.views.set(l.id, v);
      }
      const s = Math.sin(l.tilt);
      AX.set(Math.sin(l.yaw) * s, Math.cos(l.tilt), Math.cos(l.yaw) * s).normalize();
      Q.setFromUnitVectors(UP, AX);
      QR.setFromAxisAngle(UP, l.roll);
      Q.multiply(QR);
      POS.set(l.x, l.y, l.z);
      if (fresh || v.position.distanceTo(POS) > 3 || l.phase === 'fall') {
        v.position.copy(POS);
        v.quaternion.copy(Q);
      } else {
        v.position.lerp(POS, 0.4);
        v.quaternion.slerp(Q, 0.4);
      }
      // the crown flattens once it lies on the ground (branches crushed), not while falling
      const crown = v.userData.crown as THREE.Mesh;
      const flat = l.phase === 'fall' ? 1.25 : 0.8;
      crown.scale.y += (flat - crown.scale.y) * 0.2;
    }
    for (const [id, v] of this.views)
      if (!live.has(id)) {
        this.scene.remove(v);
        v.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
        this.views.delete(id);
      }
  }
}
