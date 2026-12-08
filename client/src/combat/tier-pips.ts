/**
 * S-79ec6c1 — the rematch tier as small pips in the boss meter ring (the ring over the boss's head, boss-view.ts
 * setMeter). Tier 1..3 (shared REMATCH_MAX_TIER) = 1..3 warm-amber dots in a row inside the ring (its middle is empty;
 * below it they read as part of the head), facing the camera like the ring; tier 0 (first meeting) = none. Pairs with the name card's «реванш 2» (S-73dcffc). Every mode.
 * The pips are a child of the boss view's group, so they follow its scale and hide with it.
 */
import * as THREE from 'three';
import { bossRecipe } from '../mobs/boss-recipes';
import { tierPips } from './boss-encounter';

const PIP_GEO = new THREE.CircleGeometry(0.075, 12);
const PIP_MAT = new THREE.MeshBasicMaterial({ color: 0xffc35a, transparent: true, depthWrite: false });
const RIM_GEO = new THREE.RingGeometry(0.075, 0.1, 12);
const RIM_MAT = new THREE.MeshBasicMaterial({ color: 0x3a2a14, transparent: true, opacity: 0.8, depthWrite: false });
const GAP = 0.24;
export const tierPipStats = { shown: 0, last: 0 };

export class TierPips {
  private readonly rows = new Map<string, { g: THREE.Group; n: number; y: number }>();
  private readonly camQ = new THREE.Quaternion();
  private readonly groupQ = new THREE.Quaternion();

  /** Every frame per boss. `body`: the boss view's group (the meter's parent). */
  update(uid: string, id: string, body: THREE.Object3D, tier: number | undefined, cam: THREE.Camera): void {
    const n = tierPips(tier);
    let rec = this.rows.get(uid);
    if (rec && rec.n !== n) {
      rec.g.removeFromParent();
      this.rows.delete(uid);
      rec = undefined;
    }
    if (!n) return;
    if (!rec) {
      const g = new THREE.Group();
      g.name = 'b1TierPips';
      for (let i = 0; i < n; i++) {
        const x = (i - (n - 1) / 2) * GAP;
        const rim = new THREE.Mesh(RIM_GEO, RIM_MAT);
        const pip = new THREE.Mesh(PIP_GEO, PIP_MAT);
        rim.position.x = pip.position.x = x;
        pip.position.z = 0.001;
        rim.renderOrder = pip.renderOrder = 10;
        g.add(rim, pip);
      }
      let h = 3;
      try {
        h = bossRecipe(id as never).height;
      } catch {
        /* unknown id: default height */
      }
      body.add(g);
      rec = { g, n, y: h + 0.65 }; // the meter's centre (height + 0.65, 1.3 m across)
      this.rows.set(uid, rec);
      tierPipStats.shown++;
      tierPipStats.last = n;
    }
    // face the camera, as the meter does
    cam.getWorldQuaternion(this.camQ);
    body.getWorldQuaternion(this.groupQ);
    rec.g.quaternion.copy(this.groupQ.invert().multiply(this.camQ));
    rec.g.position.set(0, rec.y, 0);
    rec.g.translateZ(0.02); // just in front of the ring
  }

  keep(alive: ReadonlySet<string>): void {
    for (const [uid, rec] of this.rows) if (!alive.has(uid)) {
      rec.g.removeFromParent();
      this.rows.delete(uid);
    }
  }

  count(uid: string): number {
    return this.rows.get(uid)?.n ?? 0;
  }
}
