/**
 * GFX-17 (ITEMS/GFX): each visible remote member holds the tool selected on their own hotbar, in the adult rig's named hand
 * socket `hero-held-tool` (remote rigs never get holdTool, so the socket is otherwise empty), and that tool takes the
 * member's own grade and wear (GFX-15 look). Their gear groups (`gear:<id>`, built by G194 wearGear) take their equipQ wear
 * (GFX-16 look). Read-only from state.slices; remote-players.ts is not touched. A rig is walked only when that member's
 * signature changes, or every 30th call (a gear group rebuilt by a grade change is re-tinted within half a second).
 * Rigs without a named socket (child rigs) only get the gear wear. Off with ?remoteheld=0. QA readout: window.__tfRemoteHeld.
 */
import * as THREE from 'three';
import type { GameState } from '@shared/types.ts';
import { shapedToolMesh } from '../actors/tool-meshes.ts';
import { applyCondition } from '../actors/held-look.ts';
import { lookKey, toolLook } from '../actors/held-look-model.ts';
import { gearKey, gearLook } from '../actors/gear-wear-model.ts';
import { memberGear, memberTool, memberToolCondition, memberView } from './remote-held-model.ts';

export const SOCKET = 'hero-held-tool';

export function remoteHeldOn(search = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('remoteheld') !== '0';
}

/** e2e readout per member. */
export type HeldRec = { tool: string | null; key: string; metal: number; socket: boolean; gear: Record<string, { key: string; color: number; metal: number }> };

type Visible = { id: string; sleeping?: boolean };

export class RemoteHeld {
  private on = remoteHeldOn();
  readonly members: Record<string, HeldRec> = {};
  private sigs = new Map<string, string>();
  private tick = 0;
  private scene: THREE.Object3D | null = null;

  constructor() {
    if (this.on) (globalThis as { __tfRemoteHeld?: RemoteHeld }).__tfRemoteHeld = this;
  }

  /** Once a frame, after remotePlayers.sync. */
  update(scene: THREE.Object3D, visible: ReadonlyArray<Visible>, state: GameState): void {
    if (!this.on) return;
    this.scene = scene;
    const periodic = ++this.tick % 30 === 0;
    const seen = new Set<string>();
    for (const v of visible) {
      seen.add(v.id);
      const m = memberView(state, v.id);
      const tool = memberTool(m, !!v.sleeping);
      const tc = memberToolCondition(m, tool);
      const gear = memberGear(m);
      const eq = (m?.equipQ ?? {}) as Record<string, { g?: number } | undefined>;
      const sig = `${tool ?? ''}|${tc ? lookKey(tool!, tc.grade, tc.cond) : ''}|${gear.map((c) => `${gearKey(c.id, c.cond)}:${eq[c.slot]?.g ?? 0}`).join(',')}`;
      if (this.sigs.get(v.id) === sig && !periodic) continue;
      const root = scene.getObjectByName(`remote-${v.id}`);
      if (!root) continue;
      this.sigs.set(v.id, sig);
      const rec: HeldRec = (this.members[v.id] ??= { tool: null, key: '', metal: -1, socket: false, gear: {} });
      const socket = root.getObjectByName(SOCKET);
      rec.socket = !!socket;
      if (socket) this.hold(socket, tool, tc, rec);
      this.wear(root, gear, rec);
    }
    for (const id of Object.keys(this.members)) {
      if (seen.has(id)) continue;
      delete this.members[id];
      this.sigs.delete(id);
    }
  }

  private hold(socket: THREE.Object3D, tool: string | null, tc: ReturnType<typeof memberToolCondition>, rec: HeldRec): void {
    if (socket.userData.remoteTool !== tool) {
      socket.userData.remoteTool = tool;
      while (socket.children.length) drop(socket, socket.children[0]!);
      const mesh = tool ? shapedToolMesh(tool) : null;
      if (mesh) socket.add(mesh);
      rec.key = '';
      rec.metal = -1;
    }
    rec.tool = socket.children.length ? tool : null;
    const held = socket.children[0];
    if (!held || !tool || !tc) return;
    const key = lookKey(tool, tc.grade, tc.cond);
    if (held.userData.heldLookKey === key) return;
    held.userData.heldLookKey = key;
    rec.key = key;
    rec.metal = applyCondition(held, toolLook(tc.grade, tc.cond));
  }

  private wear(root: THREE.Object3D, gear: ReturnType<typeof memberGear>, rec: HeldRec): void {
    const keys = new Map(gear.map((c) => [`gear:${c.id}`, { ...c, key: gearKey(c.id, c.cond) }]));
    const out: HeldRec['gear'] = {};
    if (keys.size) {
      root.traverse((o) => {
        const c = keys.get(o.name);
        if (!c) return;
        const prev = rec.gear[c.slot]?.key === c.key ? rec.gear[c.slot] : undefined;
        const r = (out[c.slot] ??= { key: c.key, color: prev?.color ?? -1, metal: prev?.metal ?? -1 });
        if (o.userData.gearWearKey === c.key) return;
        o.userData.gearWearKey = c.key;
        const metal = applyCondition(o, gearLook(c.cond));
        if (metal >= 0) r.metal = metal;
        let first: THREE.Mesh | undefined;
        o.traverse((q) => { if (!first && (q as THREE.Mesh).isMesh) first = q as THREE.Mesh; });
        const fm = first?.material as THREE.MeshStandardMaterial | undefined;
        if (fm?.color) r.color = fm.color.getHex();
      });
    }
    rec.gear = out;
  }

  /** e2e close-up: world centre of a member's held tool and the avatar's yaw, or null. */
  where(id: string): { x: number; y: number; z: number; yaw: number } | null {
    const root = this.scene?.getObjectByName(`remote-${id}`);
    const held = root?.getObjectByName(SOCKET)?.children[0];
    if (!root || !held) return null;
    const v = new THREE.Box3().setFromObject(held).getCenter(new THREE.Vector3());
    return { x: v.x, y: v.y, z: v.z, yaw: root.rotation.y };
  }
}

/** Removes a held clone; its geometry is the shared prototype's, only the per-mesh material copies are its own. */
function drop(parent: THREE.Object3D, obj: THREE.Object3D): void {
  parent.remove(obj);
  obj.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh && mesh.userData.heldBase) (mesh.material as THREE.Material).dispose();
  });
}
