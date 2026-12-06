import * as THREE from 'three';
import type { CharacterRig } from '../actors/character';
import { applyGearLodRoot, gearLodLevel } from '../actors/gear-lod.ts';
import type { TfClient } from './tf-client';
import { BODY_SCALE, bodyKind, decodeAppearance, type Appearance } from '../../../shared/appearance.ts';
import type { RemoteGear } from '../../../shared/remote-gear.ts';

interface Slot {
  rig: CharacterRig;
  blob: THREE.Object3D;
  char: string;
  /** Wire code of the look this rig was built from. */
  app: string;
  /** G194: last applied wearGear signature */
  gearSig: string;
}

export interface RemoteDeps {
  scene: THREE.Scene;
  makeRig(char: 'hero' | 'jacqueline' | 'adam', app?: Appearance): CharacterRig;
  makeBlob(): THREE.Object3D;
}

/** Other family members: interpolated while online, lying on their last spot while offline. */
export class RemotePlayers {
  private slots = new Map<string, Slot>();
  private readonly deps: RemoteDeps;
  constructor(deps: RemoteDeps) {
    this.deps = deps;
  }

  /** Visible (or sleeping) avatar ids, for tests and the HUD. */
  get ids(): string[] {
    return [...this.slots.entries()].filter(([, s]) => s.rig.root.visible).map(([id]) => id);
  }

  snapshot(): { id: string; char: string; app: string; scale: number; x: number; y: number; z: number; sleeping: boolean }[] {
    return [...this.slots.entries()]
      .filter(([, s]) => s.rig.root.visible)
      .map(([id, s]) => ({
        id,
        char: s.char,
        app: s.app,
        scale: s.rig.root.scale.x,
        x: s.rig.root.position.x,
        y: s.rig.root.position.y,
        z: s.rig.root.position.z,
        sleeping: Math.abs(s.rig.root.rotation.x) > 1,
      }));
  }

  sync(
    net: TfClient,
    dt: number,
    camera: THREE.Camera,
    ground: (x: number, z: number) => number,
    /** G194: wardrobe for this member (from state slices). */
    gearOf?: (playerId: string) => RemoteGear | null,
  ): void {
    const wanted = new Set<string>();
    if (net.room) {
      for (const m of net.room.members) {
        if (m.id === net.playerId) continue;
        wanted.add(m.id);
        const pose = net.poseOf(m.id);
        let slot = this.slots.get(m.id);
        const appCode = m.char === 'hero' ? (m.app ?? '') : '';
        if (slot && (slot.char !== m.char || slot.app !== appCode)) {
          this.drop(m.id);
          slot = undefined;
        }
        if (!slot) {
          const look = appCode ? decodeAppearance(appCode) : null;
          const rig = this.deps.makeRig(m.char, look ?? undefined);
          if (look) rig.root.scale.multiplyScalar(BODY_SCALE[bodyKind(look)]);
          rig.root.name = `remote-${m.id}`;
          rig.root.rotation.order = 'YXZ';
          const blob = this.deps.makeBlob();
          this.deps.scene.add(rig.root, blob);
          slot = { rig, blob, char: m.char, app: appCode, gearSig: '' };
          this.slots.set(m.id, slot);
        }
        const { rig, blob } = slot;
        if (!pose) {
          rig.root.visible = false;
          blob.visible = false;
          continue;
        }
        const sleeping = !m.online;
        const gy = ground(pose.x, pose.z);
        rig.root.visible = true;
        rig.root.position.set(pose.x, sleeping ? gy + 0.25 : Math.max(gy, pose.y - 1), pose.z);
        rig.root.rotation.set(sleeping ? -1.48 : 0, pose.yaw + (rig.facingOffset ?? 0), 0);
        rig.setAnim(sleeping ? 'idle' : pose.anim);
        rig.update(dt, camera);
        rig.setVisibleBody(true);
        // G194: apply peer wardrobe when the slice changes
        if (gearOf && rig.wearGear) {
          const gear = gearOf(m.id);
          if (gear && gear.sig !== slot.gearSig) {
            slot.gearSig = gear.sig;
            rig.wearGear(gear.equipment, gear.grades);
          }
        }
        // G188: peel fine gear beyond HERO_GEAR_FULL_DIST
        const cam = camera.position;
        applyGearLodRoot(rig.root, gearLodLevel(Math.hypot(pose.x - cam.x, pose.z - cam.z)));
        rig.root.updateMatrixWorld(true);
        blob.visible = true;
        blob.position.set(pose.x, gy + 0.03, pose.z);
      }
    }
    for (const id of [...this.slots.keys()]) if (!wanted.has(id)) this.drop(id);
  }

  private drop(id: string): void {
    const s = this.slots.get(id);
    if (!s) return;
    this.deps.scene.remove(s.rig.root, s.blob);
    this.slots.delete(id);
  }
}
