/**
 * S-1c8c657 — a small amber ring on the ground where the sling stone (or the arrow) will land while aiming, like the
 * blowpipe's ring. Spot = land-spot.ts; flat on the terrain, a soft pulse; hidden otherwise. Every mode.
 */
import * as THREE from 'three';
import type { GameState } from '../../../shared/types.ts';
import { landSpot } from './land-spot';
import { registerCombatLayer } from './layers';

export const landMarkerStats = { on: false, frames: 0, x: 0, z: 0 };

export class LandMarker {
  readonly mesh: THREE.Mesh;
  private t = 0;
  private readonly heightAt: (x: number, z: number) => number;

  constructor(scene: THREE.Scene, heightAt: (x: number, z: number) => number) {
    this.heightAt = heightAt;
    this.mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.2, 0.3, 28),
      new THREE.MeshBasicMaterial({ color: 0xffc35a, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }),
    );
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.renderOrder = 5;
    this.mesh.visible = false;
    this.mesh.name = 'b1LandMarker';
    scene.add(this.mesh);
    registerCombatLayer(this.mesh);
  }

  update(state: GameState, dt: number): void {
    const spot = state.panel ? null : landSpot(state.aimPath, state.hotbar[state.hotbarIndex], state.player.aiming, !!state.aimTargetId, this.heightAt);
    landMarkerStats.on = !!spot;
    this.mesh.visible = !!spot;
    if (!spot) return;
    this.t += dt;
    landMarkerStats.frames++;
    landMarkerStats.x = spot.x;
    landMarkerStats.z = spot.z;
    this.mesh.position.set(spot.x, this.heightAt(spot.x, spot.z) + 0.06, spot.z);
    this.mesh.scale.setScalar(1 + 0.12 * Math.sin(this.t * 6));
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
