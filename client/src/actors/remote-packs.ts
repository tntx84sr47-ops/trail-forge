/**
 * GFX-11 (ITEMS/GFX): other players' trade packs show. Every remote avatar (net/remote-players.ts, root `remote-<id>`)
 * whose player hauls a pack (`state.market.packs[id]`) carries the GFX-10 pack crate on its `gear-bag` socket; in
 * Hardcore that is who carries loot. One merged mesh per carrier (geometry shared by pack key + bag), re-attached when the
 * gear code clears the socket, removed on delivery or when the avatar leaves. Off with ?load=0 (same switch as GFX-9/10).
 */
import * as THREE from 'three';
import { loadOn, mergePieces } from './carry-load.ts';
import { packKey, packLayout } from './trade-pack-model.ts';

type Packs = Readonly<Record<string, { key: string } | undefined>> | undefined;

export class RemotePacks {
  private on = loadOn();
  private geo = new Map<string, THREE.BufferGeometry>();
  private mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 });
  private worn = new Map<string, { mesh: THREE.Mesh; key: string }>();

  constructor() {
    (globalThis as { __tfRemotePacks?: RemotePacks }).__tfRemotePacks = this;
  }

  /** Once a frame after the remote avatars sync. `ids` = visible remote players; `bagOf` = a backpack is worn. */
  update(scene: THREE.Object3D, ids: ReadonlyArray<string>, packs: Packs, bagOf: (id: string) => boolean): void {
    if (!this.on) return;
    const live = new Set<string>();
    for (const id of ids) {
      const pack = packs?.[id];
      if (!pack?.key) continue;
      const host = scene.getObjectByName(`remote-${id}`)?.getObjectByName('gear-bag');
      if (!host) continue;
      live.add(id);
      const bag = bagOf(id);
      const key = packKey(pack.key, bag);
      let w = this.worn.get(id);
      if (!w || w.key !== key) {
        let g = this.geo.get(key);
        if (!g) this.geo.set(key, (g = mergePieces(packLayout(pack.key, bag))));
        if (w) w.mesh.geometry = g;
        else {
          const mesh = new THREE.Mesh(g, this.mat);
          mesh.name = 'remote-pack';
          mesh.castShadow = false;
          mesh.raycast = () => {};
          w = { mesh, key };
          this.worn.set(id, w);
        }
        w.key = key;
      }
      if (w.mesh.parent !== host) host.add(w.mesh);
    }
    for (const [id, w] of this.worn) {
      if (live.has(id)) continue;
      w.mesh.removeFromParent();
      this.worn.delete(id);
    }
  }

  /** Remote ids that carry a pack now (e2e). */
  carriers(): string[] {
    return [...this.worn.keys()];
  }
}
