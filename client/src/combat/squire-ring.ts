/**
 * SQ1 (S-3fd4737) — the squire spot on the child's own phone: a soft gold ring on the ground 2.5 m behind the grown-up
 * (shared/combat/squire.ts) and one banner line per boss («Встань за взрослым — подавай ему вещи»). Only the child sees
 * it; the grown-up's screen does not change. Nothing happens if she never goes there (LEAD: no timer, no blame).
 * One mesh, one draw call while shown.
 */
import * as THREE from 'three';
import type { GameState } from '../../../shared/types.ts';
import { squireOf, atSquireSpot, SQUIRE_SPOT_R } from '../../../shared/combat/squire.ts';

export const SQUIRE_LINE: [string, string] = ['Встань за взрослым — подавай ему вещи', 'Stand behind the grown-up — hand them things'];
export const squireStats = { shown: false, at: false, lines: 0, x: 0, z: 0 };

export class SquireRing {
  readonly mesh: THREE.Mesh;
  private readonly told = new Set<string>();
  private t = 0;

  constructor(scene: THREE.Scene) {
    const geo = new THREE.RingGeometry(SQUIRE_SPOT_R * 0.62, SQUIRE_SPOT_R, 40);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffd45a, transparent: true, opacity: 0.7, depthWrite: false });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.name = 'b1-squire-ring';
    this.mesh.visible = false;
    this.mesh.renderOrder = 2;
    scene.add(this.mesh);
  }

  update(state: GameState, dt: number, heightAt: (x: number, z: number) => number, ru: boolean, say: (text: string, sec: number) => void, blocked: boolean): void {
    const spot = squireOf(state, state.activeId);
    squireStats.shown = !!spot;
    this.mesh.visible = !!spot;
    if (!spot) {
      squireStats.at = false;
      return;
    }
    const at = atSquireSpot(state, state.activeId, spot);
    squireStats.at = at;
    squireStats.x = spot.x;
    squireStats.z = spot.z;
    this.t += dt;
    this.mesh.position.set(spot.x, heightAt(spot.x, spot.z) + 0.05, spot.z);
    (this.mesh.material as THREE.MeshBasicMaterial).opacity = at ? 0.85 : 0.6 + 0.2 * Math.sin(this.t * 3);
    if (!this.told.has(spot.boss) && !blocked && !state.panel) {
      this.told.add(spot.boss);
      squireStats.lines++;
      say(ru ? SQUIRE_LINE[0] : SQUIRE_LINE[1], 4);
    }
  }
}
