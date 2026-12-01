import * as THREE from 'three';
import type { Game } from '../mock-game';

export class CameraRig {
  readonly camera: THREE.PerspectiveCamera;
  private readonly desired = new THREE.Vector3();
  private readonly current = new THREE.Vector3();
  private readonly look = new THREE.Vector3();
  private readonly ray = new THREE.Raycaster();
  private distance = 5.2;

  constructor() {
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.08, 1200);
    this.current.set(0, 3, 6);
  }

  resize(w: number, h: number): void {
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
  }

  update(dt: number, game: Game, subject: THREE.Object3D, colliders: THREE.Object3D[]): void {
    const p = game.state.player;
    const head = new THREE.Vector3(0, p.crouching ? 1.15 : 1.55, 0).applyMatrix4(subject.matrixWorld);

    if (game.state.cameraMode === 'first') {
      this.desired.copy(head);
      this.desired.y += 0.05;
      this.current.lerp(this.desired, 1 - Math.pow(0.001, dt));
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
      Math.sin(pitch) + 0.35,
      -Math.cos(yaw) * Math.cos(pitch),
    ).normalize();

    this.desired.copy(head).addScaledVector(back, this.distance);

    // Camera collision: shorten boom if terrain/trees hit
    this.ray.set(head, back);
    this.ray.far = this.distance;
    const hits = this.ray.intersectObjects(colliders, true);
    let dist = this.distance;
    if (hits.length) {
      dist = Math.max(1.2, hits[0].distance - 0.25);
    }
    this.desired.copy(head).addScaledVector(back, dist);

    // Keep above ground a bit
    const minY = head.y - 0.2;
    if (this.desired.y < minY) this.desired.y = minY;

    const a = 1 - Math.pow(0.0008, dt);
    this.current.lerp(this.desired, a);
    this.camera.position.copy(this.current);
    this.camera.lookAt(head);
  }
}
