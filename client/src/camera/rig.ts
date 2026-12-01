import * as THREE from 'three';
import type { Game } from '@shared/index.ts';

export class CameraRig {
  readonly camera: THREE.PerspectiveCamera;
  private readonly desired = new THREE.Vector3();
  private readonly current = new THREE.Vector3();
  private readonly look = new THREE.Vector3();
  private readonly ray = new THREE.Raycaster();
  private readonly boomTarget = new THREE.Vector3();
  private distance = 6.4;
  private readonly minDist = 1.85;
  private liveDist = 6.4;

  constructor() {
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.08, 1600);
    this.current.set(0, 3.8, 7.0);
  }

  resize(w: number, h: number): void {
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
  }

  /** Instantly place boom behind subject (for __tf.cameraBasis probes). */
  snap(game: Game, subject: THREE.Object3D, colliders: THREE.Object3D[] = []): void {
    this.update(10, game, subject, colliders, true);
  }

  update(
    dt: number,
    game: Game,
    subject: THREE.Object3D,
    colliders: THREE.Object3D[],
    snap = false,
  ): void {
    const p = game.state.player;
    const head = new THREE.Vector3(0, p.crouching ? 1.15 : 1.55, 0).applyMatrix4(subject.matrixWorld);

    if (game.state.cameraMode === 'first') {
      this.desired.copy(head);
      this.desired.y += 0.05;
      if (snap) this.current.copy(this.desired);
      else this.current.lerp(this.desired, 1 - Math.pow(0.001, dt));
      this.camera.position.copy(this.current);
      this.look.set(
        head.x + Math.sin(p.yaw) * Math.cos(p.pitch),
        head.y + Math.sin(p.pitch),
        head.z + Math.cos(p.yaw) * Math.cos(p.pitch),
      );
      this.camera.lookAt(this.look);
      return;
    }

    const yaw = p.yaw;
    const pitch = p.pitch;
    const back = new THREE.Vector3(
      -Math.sin(yaw) * Math.cos(pitch),
      // Keep boom high enough to see crowns instead of trunk-only horizon
      Math.sin(pitch) + 0.55,
      -Math.cos(yaw) * Math.cos(pitch),
    ).normalize();

    // Raycast camera boom vs trunks / terrain / buildings — soft pull-out
    this.ray.set(head, back);
    this.ray.far = this.distance + 0.35;
    const hits = this.ray.intersectObjects(colliders, true);
    let want = this.distance;
    if (hits.length) {
      want = Math.max(this.minDist, hits[0].distance - 0.4);
    }
    // Smooth boom length so camera eases out of trunks/buildings
    if (snap) {
      this.liveDist = want;
    } else {
      const pull = want < this.liveDist ? 1 - Math.pow(0.0002, dt) : 1 - Math.pow(0.02, dt);
      this.liveDist += (want - this.liveDist) * pull;
    }

    this.boomTarget.copy(head).addScaledVector(back, this.liveDist);
    const minY = head.y + 0.35;
    if (this.boomTarget.y < minY) this.boomTarget.y = minY;

    if (snap) this.current.copy(this.boomTarget);
    else {
      const a = 1 - Math.pow(0.0012, dt);
      this.current.lerp(this.boomTarget, a);
    }
    this.camera.position.copy(this.current);
    this.camera.lookAt(head);
  }
}
