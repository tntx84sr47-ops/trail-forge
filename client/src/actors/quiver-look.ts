/**
 * GFX-24 (ITEMS/GFX): draws quiver-look-model.ts. A leather quiver (one merged mesh: tube, rim, strap ring) under the
 * hero's `gear-vest` socket at the back-left, leaning so its mouth sits by the left shoulder; beside a pack when one is
 * worn (not behind it, where the GFX-23 back tool and the GFX-9 load already are). The shafts in it are one
 * InstancedMesh (a stub of shaft + a cross of two vanes, per-instance colour by ammo), so one quiver is 2 draws.
 * Local hero and visible remote members. Re-built only when the quiver's key or the pack changes; re-attached if a gear
 * rebuild clears the socket (every 30th call). Off with ?quiver3d=0. QA readout: window.__tfQuiver3d.
 * GFX-61: the quiver and its fletchings take the wearer's weather (carried-weather.ts), re-tinted in place.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GameState } from '@shared/types.ts';
import { memberView } from '../net/remote-held-model.ts';
import { applyCondition } from './held-look.ts';
import { carriedKey, carriedLook, carriedWeather } from './carried-weather.ts';
import { fletchColor, MAX_SHOWN, MOUTH_R, quiverKey, quiverOf, shaftLayout } from './quiver-look-model.ts';

export function quiver3dOn(search = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('quiver3d') !== '0';
}

const LEN = 0.46;
const BODY_GEO = (() => {
  const tube = new THREE.CylinderGeometry(MOUTH_R + 0.008, MOUTH_R - 0.002, LEN, 10, 1, true);
  const bottom = new THREE.CircleGeometry(MOUTH_R - 0.002, 10).rotateX(Math.PI / 2).translate(0, -LEN / 2, 0);
  const rim = new THREE.TorusGeometry(MOUTH_R + 0.008, 0.007, 5, 12).rotateX(Math.PI / 2).translate(0, LEN / 2, 0);
  const band = new THREE.TorusGeometry(MOUTH_R + 0.01, 0.006, 5, 12).rotateX(Math.PI / 2).translate(0, -LEN * 0.18, 0);
  return mergeGeometries([tube.toNonIndexed(), bottom.toNonIndexed(), rim.toNonIndexed(), band.toNonIndexed()])!;
})();
const BODY_MAT = new THREE.MeshStandardMaterial({ color: 0x6b4a2e, roughness: 0.85, side: THREE.DoubleSide });
/** A shaft stub (above the mouth) with two crossed vanes at its top; origin at the mouth. */
const SHAFT_GEO = (() => {
  const shaft = new THREE.CylinderGeometry(0.0045, 0.0045, 0.16, 4).translate(0, 0.0, 0);
  const v1 = new THREE.BoxGeometry(0.026, 0.06, 0.003).translate(0, 0.05, 0);
  const v2 = new THREE.BoxGeometry(0.003, 0.06, 0.026).translate(0, 0.05, 0);
  return mergeGeometries([shaft.toNonIndexed(), v1.toNonIndexed(), v2.toNonIndexed()])!;
})();
const SHAFT_MAT = new THREE.MeshStandardMaterial({ roughness: 0.8 });

/** Back-left of the torso (gear-vest space: +x right, −z behind), mouth by the left shoulder. */
const POSE = { x: -0.14, y: 0.24, z: -0.17, rz: 0.32, rx: -0.12 };
const POSE_PACK = { x: -0.31, y: 0.4, z: -0.11, rz: 0.16, rx: -0.1 };

export type QuiverRec = { kind: string; item: string; shown: number; count: number; /** GFX-61: the applied weather key ('' = dry / off). */ weather?: string };
type Visible = { id: string };

export class QuiverLook {
  private readonly on = quiver3dOn();
  readonly members: Record<string, QuiverRec | null> = {};
  private readonly sigs = new Map<string, string>();
  private readonly groups = new Map<string, THREE.Group>();
  private tick = 0;
  private readonly m = new THREE.Matrix4();
  private readonly c = new THREE.Color();

  constructor() {
    if (this.on) (globalThis as { __tfQuiver3d?: QuiverLook }).__tfQuiver3d = this;
  }

  update(scene: THREE.Object3D, hero: THREE.Object3D | null | undefined, remotes: ReadonlyArray<Visible>, state: GameState): void {
    if (!this.on) return;
    const periodic = ++this.tick % 30 === 0;
    const seen = new Set<string>();
    const todo: { id: string; root: THREE.Object3D | null | undefined }[] = [{ id: state.activeId, root: hero }];
    for (const r of remotes) todo.push({ id: r.id, root: scene.getObjectByName(`remote-${r.id}`) });
    for (const { id, root } of todo) {
      if (!id || !root) continue;
      seen.add(id);
      const mv = memberView(state, id);
      const q = quiverOf(state, mv);
      const pack = !!(mv?.equipment as Record<string, unknown> | undefined)?.bag;
      const sig = `${root.uuid}|${pack ? 1 : 0}|${quiverKey(q)}`;
      const same = this.sigs.get(id) === sig;
      const w = carriedWeather(state, id);
      const wk = q ? carriedKey(w, 'quiver') : '';
      if (same && !periodic && this.groups.get(id)?.userData.weatherKey === wk) continue;
      this.sigs.set(id, sig);
      this.members[id] = q ? { kind: q.kind, item: q.item, shown: q.shown, count: q.count, weather: wk } : null;
      let g = this.groups.get(id);
      if (!q) {
        g?.removeFromParent();
        this.groups.delete(id);
        continue;
      }
      const socket = root.getObjectByName('gear-vest');
      if (!socket) continue;
      if (!g || !same) {
        g?.removeFromParent();
        g = this.build(q.shown, fletchColor(q.item));
        this.groups.set(id, g);
      }
      const p = pack ? POSE_PACK : POSE;
      g.position.set(p.x, p.y, p.z);
      g.rotation.set(p.rx, 0, p.rz);
      if (g.parent !== socket) socket.add(g);
      // GFX-61: the wearer's weather on the leather and the fletchings (a fresh group is dry: tint it when weather is on)
      if (g.userData.weatherKey !== wk) {
        g.userData.weatherKey = wk;
        const wl = carriedLook(w, 'quiver');
        applyCondition(g, { metal: [1, 1, 1], rust: 0, rough: 0, grime: 0, fade: 0, glow: 0, glowI: 0, ...(wl ?? {}) });
      }
    }
    for (const id of [...this.groups.keys()]) {
      if (seen.has(id)) continue;
      this.groups.get(id)!.removeFromParent();
      this.groups.delete(id);
      this.sigs.delete(id);
      delete this.members[id];
    }
  }

  private build(shown: number, color: number): THREE.Group {
    const g = new THREE.Group();
    g.name = 'quiver-3d';
    const body = new THREE.Mesh(BODY_GEO, BODY_MAT);
    body.name = 'quiver-body';
    body.raycast = () => {};
    g.add(body);
    const shafts = new THREE.InstancedMesh(SHAFT_GEO, SHAFT_MAT, MAX_SHOWN);
    shafts.name = 'quiver-shafts';
    shafts.raycast = () => {};
    shafts.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX_SHOWN * 3), 3);
    const lay = shaftLayout(shown);
    lay.forEach((s, i) => {
      this.m.makeRotationY(s.ry).setPosition(s.x, LEN / 2 + s.h - 0.04, s.z);
      shafts.setMatrixAt(i, this.m);
      shafts.setColorAt(i, this.c.setHex(color));
    });
    shafts.count = lay.length;
    shafts.instanceMatrix.needsUpdate = true;
    shafts.instanceColor.needsUpdate = true;
    g.add(shafts);
    return g;
  }
}
