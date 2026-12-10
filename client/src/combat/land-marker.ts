/**
 * S-1c8c657 — a small amber ring on the ground where the sling stone (or the arrow) will land while aiming, like the
 * blowpipe's ring. Spot = land-spot.ts; flat on the terrain, a soft pulse; hidden otherwise. Every mode.
 * S-b3df4bc: in the perfect window (a sling spin in its sweet spot, a steady full bow draw) the ring turns the same warm
 * white as the Fire ring, so the eye on the target sees «now» without looking at the button.
 */
import * as THREE from 'three';
import type { GameState } from '../../../shared/types.ts';
import { landSpot } from './land-spot';
import { registerCombatLayer } from './layers';
import { SPIN_PERFECT, spinArc, type SpinIn } from './fire-ring';

export const landMarkerStats = { on: false, frames: 0, x: 0, z: 0, perfect: false, perfectFrames: 0 };
export const LAND_AMBER = 0xffc35a;
export const LAND_PERFECT = 0xfff8ec; // = SPIN_PERFECT

export class LandMarker {
  readonly mesh: THREE.Mesh;
  private t = 0;
  private readonly heightAt: (x: number, z: number) => number;

  constructor(scene: THREE.Scene, heightAt: (x: number, z: number) => number) {
    this.heightAt = heightAt;
    this.mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.2, 0.3, 28),
      new THREE.MeshBasicMaterial({ color: LAND_AMBER, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }),
    );
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.renderOrder = 5;
    this.mesh.visible = false;
    this.mesh.name = 'b1LandMarker';
    scene.add(this.mesh);
    registerCombatLayer(this.mesh);
  }

  update(state: GameState, dt: number, spin?: SpinIn): void {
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
    const perfect = spinArc(spin)?.color === SPIN_PERFECT; // S-b3df4bc
    landMarkerStats.perfect = perfect;
    if (perfect) landMarkerStats.perfectFrames++;
    (this.mesh.material as THREE.MeshBasicMaterial).color.setHex(perfect ? LAND_PERFECT : LAND_AMBER);
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
