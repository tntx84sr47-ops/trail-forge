/**
 * GFX-23 (ITEMS/GFX): draws stowed-kit-model.ts. For the local hero and every visible remote member, the hotbar tools
 * that are not in the hand are hung on the body: the hip tool and the lasso coil under the `gear-pants` socket (hip
 * space: +x the right side, +z forward), the long tool diagonally under `gear-vest` (torso space, −z behind the back;
 * further out when a pack is worn). The meshes are the game's own shaped tools (tool-meshes.ts) with the member's own
 * grade / wear look (GFX-15), so a stowed axe is the same axe as in the hand. Our groups are re-attached when a gear
 * rebuild clears a socket (checked every 30th call), and re-meshed only when the kit or its look changes.
 * Off with ?stowkit=0. QA readout: window.__tfStowKit.
 */
import * as THREE from 'three';
import type { GameState } from '@shared/types.ts';
import { shapedToolMesh } from './tool-meshes.ts';
import { applyCondition } from './held-look.ts';
import { lookKey, toolLook } from './held-look-model.ts';
import { memberToolCondition, memberView } from '../net/remote-held-model.ts';
import { stowedKit, stowKey, type StowPlace } from './stowed-kit-model.ts';

export function stowKitOn(search = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('stowkit') !== '0';
}

/** Socket and pose per place (socket-local). Long tools hang diagonally across the back, head over the right shoulder. */
/** `fit`: where the tool's box goes after rotation — 'top' puts its top at y (a head hooked on the belt), 'mid' its centre. */
type Pose = { socket: string; x: number; y: number; z: number; rx: number; ry: number; rz: number; s: number; fit: 'top' | 'mid' };
const POSE: Record<StowPlace, Pose> = {
  // tool heads are built at −y (grip at the origin): rz = π puts the head up, hooked on the belt, the handle down the thigh
  hip: { socket: 'gear-pants', x: 0.27, y: 0.1, z: 0.02, rx: 0, ry: Math.PI / 2, rz: Math.PI, s: 0.9, fit: 'top' },
  coil: { socket: 'gear-pants', x: -0.28, y: -0.1, z: 0.02, rx: 0, ry: Math.PI / 2, rz: 0, s: 1, fit: 'mid' },
  // across the back: the head up over the right shoulder, the handle down to the left hip
  back: { socket: 'gear-vest', x: 0.02, y: 0.3, z: -0.17, rx: 0, ry: 0, rz: Math.PI - 0.62, s: 1, fit: 'mid' },
};
const PACK_BACK_Z = -0.37;

export type StowRec = Partial<Record<StowPlace, string>>;

type Visible = { id: string; sleeping?: boolean };

export class StowedKit {
  private readonly on = stowKitOn();
  readonly members: Record<string, StowRec> = {};
  private readonly sigs = new Map<string, string>();
  private readonly groups = new Map<string, Map<StowPlace, THREE.Group>>();
  private tick = 0;

  constructor() {
    if (this.on) (globalThis as { __tfStowKit?: StowedKit }).__tfStowKit = this;
  }

  /** Once a frame: the local hero (its rig root) and the visible remote members (`remote-<id>` roots). */
  update(scene: THREE.Object3D, hero: THREE.Object3D | null | undefined, remotes: ReadonlyArray<Visible>, state: GameState): void {
    if (!this.on) return;
    const periodic = ++this.tick % 30 === 0;
    const seen = new Set<string>();
    const todo: { id: string; root: THREE.Object3D | null | undefined; sleeping: boolean }[] = [{ id: state.activeId, root: hero, sleeping: false }];
    for (const r of remotes) todo.push({ id: r.id, root: scene.getObjectByName(`remote-${r.id}`), sleeping: !!r.sleeping });
    for (const { id, root, sleeping } of todo) {
      if (!id || !root) continue;
      seen.add(id);
      const m = memberView(state, id);
      const kit = stowedKit(m, sleeping);
      const looks = kit.map((k) => {
        const c = memberToolCondition(m, k.tool);
        return c ? lookKey(k.tool, c.grade, c.cond) : '';
      });
      const pack = !!(m?.equipment as Record<string, unknown> | undefined)?.bag;
      const sig = `${root.uuid}|${pack ? 1 : 0}|${stowKey(kit, looks)}`;
      if (this.sigs.get(id) === sig && !periodic) continue;
      const changed = this.sigs.get(id) !== sig;
      this.sigs.set(id, sig);
      this.apply(id, root, kit, m, pack, changed);
    }
    for (const id of [...this.groups.keys()]) {
      if (seen.has(id)) continue;
      for (const g of this.groups.get(id)!.values()) g.removeFromParent();
      this.groups.delete(id);
      this.sigs.delete(id);
      delete this.members[id];
    }
  }

  private apply(id: string, root: THREE.Object3D, kit: ReturnType<typeof stowedKit>, m: ReturnType<typeof memberView>, pack: boolean, changed: boolean): void {
    const mine = this.groups.get(id) ?? new Map<StowPlace, THREE.Group>();
    this.groups.set(id, mine);
    const rec: StowRec = {};
    const want = new Map(kit.map((k) => [k.place, k.tool]));
    for (const [place, g] of mine)
      if (!want.has(place)) {
        g.removeFromParent();
        mine.delete(place);
      }
    for (const { place, tool } of kit) {
      const pose = POSE[place];
      const socket = root.getObjectByName(pose.socket);
      if (!socket) continue;
      let g = mine.get(place);
      if (!g || changed || g.userData.tool !== tool) {
        g?.removeFromParent();
        const mesh = shapedToolMesh(tool);
        if (!mesh) continue;
        g = new THREE.Group();
        g.name = `stow-${place}`;
        g.userData.tool = tool;
        mesh.traverse((o) => {
          const mm = o as THREE.Mesh;
          if (mm.isMesh) mm.castShadow = false;
          o.raycast = () => {};
        });
        const cond = memberToolCondition(m, tool);
        if (cond) applyCondition(mesh, toolLook(cond.grade, cond.cond));
        mesh.rotation.set(pose.rx, pose.ry, pose.rz);
        g.add(mesh);
        g.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(mesh);
        const c = box.getCenter(new THREE.Vector3());
        mesh.position.set(-c.x, pose.fit === 'top' ? -box.max.y : -c.y, -c.z); // group origin = the fit point
        mine.set(place, g);
      }
      g.position.set(pose.x, pose.y, place === 'back' && pack ? PACK_BACK_Z : pose.z);
      g.scale.setScalar(pose.s);
      if (g.parent !== socket) socket.add(g); // a gear rebuild may have cleared the socket: hang it back
      rec[place] = tool;
    }
    this.members[id] = rec;
  }
}
