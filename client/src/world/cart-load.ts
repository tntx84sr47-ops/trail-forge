/**
 * GFX-14 (ITEMS/GFX): the cart shows its load (cart-load-model.ts). ONE merged vertex-colour mesh placed on the cart
 * build each frame (so it follows the cart when a horse tows it or it rides the ferry), rebuilt only when the cargo
 * changes, hidden past 40 m from the camera focus and while the cart is still a plan/frame. No shadow casting.
 * Off with ?load=0 (same switch as the other load views). QA readout: window.__tfCartLoad.
 */
import * as THREE from 'three';
import type { GameState } from '@shared/types.ts';
import { loadOn, mergePieces } from '../actors/carry-load.ts';
import { cartLoadKey, cartLoadLayout } from './cart-load-model.ts';

const FAR = 40;
/** The drawn cart mesh sits this high over its build's y (builds.ts lift = size[1] / 2). */
const LIFT = 0.6;

export class CartLoad {
  readonly mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0 }));
  private key = '';
  private on = loadOn();
  pieces = 0;

  constructor(parent: THREE.Object3D) {
    this.mesh.name = 'cart-load';
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = true;
    this.mesh.raycast = () => {};
    this.mesh.visible = false;
    if (!this.on) return;
    parent.add(this.mesh);
    (globalThis as { __tfCartLoad?: CartLoad }).__tfCartLoad = this;
  }

  sync(state: GameState, focus: { x: number; z: number }): void {
    if (!this.on) return;
    const c = state.cart;
    const b = c ? state.builds.find((x) => x.uid === c.id) : undefined;
    const built = !!b && b.stage !== 'plan' && b.stage !== 'foundation' && b.stage !== 'frame';
    const key = built ? cartLoadKey(c!.cargo) : '';
    if (key !== this.key) {
      this.key = key;
      const pieces = key ? cartLoadLayout(c!.cargo) : [];
      this.mesh.geometry.dispose();
      this.mesh.geometry = mergePieces(pieces);
      this.pieces = pieces.length;
    }
    if (!b || !built || !this.pieces || Math.hypot(b.x - focus.x, b.z - focus.z) > FAR) {
      this.mesh.visible = false;
      return;
    }
    this.mesh.position.set(b.x, b.y + LIFT, b.z);
    this.mesh.rotation.set(0, b.rot, 0);
    this.mesh.visible = true;
  }

  /** World centre of the load's bounding box (e2e), or null when nothing is drawn. */
  where(): { x: number; y: number; z: number } | null {
    if (!this.mesh.visible || !this.pieces) return null;
    const g = this.mesh.geometry;
    g.computeBoundingBox();
    const v = g.boundingBox!.getCenter(new THREE.Vector3());
    this.mesh.updateWorldMatrix(true, false);
    v.applyMatrix4(this.mesh.matrixWorld);
    return { x: v.x, y: v.y, z: v.z };
  }
}
