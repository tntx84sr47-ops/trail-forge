import * as THREE from 'three';
import type { Game } from '@shared/index.ts';
import { aimCamera, RANGED_TOOLS } from '@shared/aim.ts';
import { cameraEaseShift, rideFollow } from '@shared/ride-controls.ts'; // ==== GROK ====
import { rideFeelOn, camOn, swayOn } from '../ui/play-flags.ts'; // ==== GROK ====
import { photoHold, photoPose } from '../photo/photo-rig.ts'; // ==== GROK ====
import { cinemaPose } from './cinema.ts'; // ==== GROK ====
import { photoEye } from '@shared/photo-frame.ts'; // ==== GROK ====
import { boomDist, orbit } from './gestures.ts'; // ==== GROK ====
import { eyeCatch, gallopFov, noteBoom, occludeDist, talkClear, type Sphere } from '@shared/camera-play.ts'; // ==== GROK ====

import { type CameraBody, MIN_CHARACTER_DIST, distToBody, pushOutOfBodies } from './bodies';
export { type CameraBody, MIN_CHARACTER_DIST, distToBody, pushOutOfBodies };

export class CameraRig {
  readonly camera: THREE.PerspectiveCamera;
  private readonly desired = new THREE.Vector3();
  private readonly current = new THREE.Vector3();
  private readonly look = new THREE.Vector3();
  private readonly ray = new THREE.Raycaster();
  private readonly boomTarget = new THREE.Vector3();
  private distance = 5.5;
  /** Close-up boom for the character editor / showcase shots (null = normal gameplay distance). */
  showcase: { dist: number; shift: number } | null = null;
  private readonly minDist = 1.85;
  private liveDist = 5.5;
  private ads = 0;
  private readonly adsPos = new THREE.Vector3();
  private readonly adsLook = new THREE.Vector3();
  private readonly talkAt = new THREE.Vector3();
  private readonly talkLook = new THREE.Vector3();
  private eyeY = Number.NaN;
  private fovNow = 60;
  private shakeAmp = 0;
  private shakeT = 0;
  private shakeDur = 0;
  /** ==== LEAD ==== CRAFT-2: 1 while the hero works at a station: the boom eases 15 % closer so the hands read. Set by main.ts. */
  craftLean = 0;
  private lean = 0;
  /** Nearby trunks, rocks and walls the boom must not enter. Set each frame from main. */
  cover: Sphere[] = [];

  constructor() {
    // Spec G7: FOV 60, distance 5.5 — hero sits in lower third
    this.camera = new THREE.PerspectiveCamera(60, 1, 0.08, 1600);
    this.current.set(0, 3.2, 6.0);
  }

  /** Brief positional camera shake (tree falling); gentle by design, no vibration API involved. */
  shake(amp: number, dur: number): void {
    const a = swayOn() ? amp : amp * 0.2; // ==== GROK ==== less sway for motion sickness
    this.shakeAmp = Math.max(this.shakeAmp, a);
    this.shakeDur = Math.max(this.shakeDur, dur);
    this.shakeT = this.shakeDur;
  }

  resize(w: number, h: number): void {
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
  }

  /** Instantly place boom behind subject (for __tf.cameraBasis probes). */
  snap(game: Game, subject: THREE.Object3D, colliders: THREE.Object3D[] = [], bodies: readonly CameraBody[] = []): void {
    this.update(10, game, subject, colliders, true, bodies);
  }

  update(
    dt: number,
    game: Game,
    subject: THREE.Object3D,
    colliders: THREE.Object3D[],
    snap = false,
    bodies: readonly CameraBody[] = [],
  ): void {
    const p = game.state.player;
    const head = new THREE.Vector3(0, p.crouching ? 1.15 : 1.55, 0).applyMatrix4(subject.matrixWorld);

    if (photoHold()) { // ==== GROK ==== free camera, same scene draw
      const pose = photoPose();
      const eye = photoEye(head.x, head.y, head.z, pose.yaw, pose.pitch, pose.dist);
      this.camera.position.set(eye.x, eye.y, eye.z);
      this.look.set(eye.lx, eye.ly, eye.lz);
      if (Math.abs(this.camera.fov - pose.fov) > 0.05) {
        this.camera.fov = pose.fov;
        this.camera.updateProjectionMatrix();
      }
      this.camera.lookAt(this.look);
      return;
    }
    const fly = cinemaPose(game); // ==== GROK ====
    if (fly) {
      this.camera.position.set(fly.x, fly.y, fly.z);
      this.look.set(fly.lx, fly.ly, fly.lz);
      this.camera.lookAt(this.look);
      return;
    }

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

    const orb = camOn() ? orbit() : { yaw: 0, pitch: 0 };
    const yaw = p.yaw + orb.yaw;
    const pitch = p.pitch + orb.pitch;
    const back = new THREE.Vector3(
      -Math.sin(yaw) * Math.cos(pitch),
      // ~2.2 m eye height feel: boom lifts above shoulders; keep crowns in frame
      Math.sin(pitch) + 0.58,
      -Math.cos(yaw) * Math.cos(pitch),
    ).normalize();

    // Raycast camera boom vs trunks / terrain / buildings — soft pull-out
    this.ray.set(head, back);
    this.lean += (this.craftLean - this.lean) * (snap ? 1 : 1 - Math.pow(0.04, dt)); // ==== LEAD ==== CRAFT-2 craft lean
    const fol = rideFollow({ mounted: !!p.mounted, gear: p.rideGear, ease: p.rideEase ?? 0, feel: rideFeelOn() }); // ==== GROK ====
    const boom = (this.showcase?.dist ?? (camOn() ? boomDist() : this.distance) * (1 - 0.15 * this.lean)) + fol.boom;
    this.ray.far = boom + 0.35;
    const hits = this.ray.intersectObjects(colliders, true);
    let want = boom;
    if (hits.length) {
      want = Math.max(this.minDist, hits[0].distance - 0.4);
    }
    if (camOn() && this.cover.length) { // ==== GROK ==== trunks, rocks, walls
      const occ = occludeDist(head.x, head.y, head.z, back.x, back.y, back.z, want, this.cover);
      if (occ < want) want = Math.max(this.minDist, occ);
    }
    // Smooth boom length so camera eases out of trunks/buildings
    if (snap) {
      this.liveDist = want;
    } else {
      const pull = want < this.liveDist ? 1 - Math.pow(0.0002, dt) : 1 - Math.pow(0.02, dt);
      this.liveDist += (want - this.liveDist) * pull;
    }
    noteBoom(this.liveDist); // ==== GROK ==== a short boom lifts the prompt further

    this.boomTarget.copy(head).addScaledVector(back, this.liveDist);
    const minY = head.y + 0.35;
    if (this.boomTarget.y < minY) this.boomTarget.y = minY;
    this.boomTarget.y += fol.lift; // ==== GROK ==== gallop sits higher

    if (snap) this.current.copy(this.boomTarget);
    else {
      let pow = fol.lerpPow;
      if (camOn() && swayOn() && p.mounted && (p.rideGear === 'gallop' || p.rideGear === 'canter')) pow = Math.max(pow, 0.12); // ==== GROK ==== gallop hangs back
      if (camOn() && !p.mounted && (p.rideEase ?? 0) > 0.02) pow = 0.28; // ==== GROK ==== dismount glides, it does not snap
      const a = 1 - Math.pow(pow, dt);
      this.current.lerp(this.boomTarget, a);
    }
    if (bodies.length) pushOutOfBodies(this.current, bodies);
    this.camera.position.copy(this.current);
    if (this.shakeT > 0 && !snap) {
      this.shakeT = Math.max(0, this.shakeT - dt);
      const k = (this.shakeT / this.shakeDur) ** 1.5 * this.shakeAmp;
      this.camera.position.x += Math.sin(this.shakeT * 83) * k;
      this.camera.position.y += Math.sin(this.shakeT * 67 + 1.3) * k;
      this.camera.position.z += Math.sin(this.shakeT * 71 + 2.1) * k;
      if (this.shakeT === 0) this.shakeAmp = this.shakeDur = 0;
    }
    const feel = (globalThis as typeof globalThis & { __tfScreenFeelOffset?: { x: number; y: number; z: number } }).__tfScreenFeelOffset; if (feel) this.camera.position.set(this.current.x + feel.x, this.current.y + feel.y, this.current.z + feel.z);
    if (!snap && !rideFeelOn()) { // ==== GROK ==== old pop offset; ridefeel glides instead
      const ease = cameraEaseShift(p.rideEase ?? 0, p.rideEaseSide ?? 0, yaw);
      this.camera.position.x += ease.x;
      this.camera.position.y += ease.y;
      this.camera.position.z += ease.z;
    }
    // Slight look-down so the hero sits in the lower third without cropping crowns.
    // A hop or a step off the horse changes head height in one frame; the eye catches up.
    const rawY = head.y - 0.12;
    if (!camOn() || snap || Number.isNaN(this.eyeY)) this.eyeY = rawY; // ==== GROK ====
    else this.eyeY = eyeCatch(this.eyeY, rawY, dt); // ==== GROK ====
    this.look.set(head.x, this.eyeY, head.z);
    {
      const wantFov = camOn() && swayOn() ? gallopFov(60, !!p.mounted, p.rideGear) : 60; // ==== GROK ====
      this.fovNow = snap ? wantFov : this.fovNow + (wantFov - this.fovNow) * (1 - Math.exp(-Math.max(0, dt) * 3));
      if (Math.abs(this.camera.fov - this.fovNow) > 0.04) {
        this.camera.fov = this.fovNow;
        this.camera.updateProjectionMatrix();
      }
    }
    if (this.showcase) {
      this.look.x += Math.cos(yaw) * this.showcase.shift;
      this.look.z -= Math.sin(yaw) * this.showcase.shift;
      this.look.y -= 0.35;
    }
    // Over-the-shoulder aim: blend to a camera that looks exactly along the aim direction (the shot uses the same pose).
    this.ads += (((p.aiming || RANGED_TOOLS.has(String(game.state.hotbar[game.state.hotbarIndex] ?? ''))) && !this.showcase ? 1 : 0) - this.ads) * (snap ? 1 : 1 - Math.pow(0.0005, dt));
    if (this.ads > 0.001) {
      const c = aimCamera({ yaw: p.yaw, pitch: p.pitch, x: p.position.x, y: p.position.y, z: p.position.z, crouching: p.crouching }, true);
      this.adsPos.set(c.x, c.y, c.z);
      // Do not poke through trunks/walls: shorten toward the head if something is in the way.
      const dirH = this.adsPos.clone().sub(head);
      const len = dirH.length();
      this.ray.set(head, dirH.normalize());
      this.ray.far = len;
      const h = this.ray.intersectObjects(colliders, true);
      if (h.length) this.adsPos.copy(head).addScaledVector(dirH, Math.max(0.4, h[0].distance - 0.2));
      // Trees are not always in the collider set: never sit inside a trunk.
      const trees = game.state.resources.filter((r) => r.kind === 'tree' && Math.hypot(r.x - head.x, r.z - head.z) < 6);
      for (let k = 0; k < 8 && trees.some((r) => Math.hypot(r.x - this.adsPos.x, r.z - this.adsPos.z) < 1.1); k++) this.adsPos.lerp(head, 0.25);
      this.adsLook.copy(this.adsPos).addScaledVector(new THREE.Vector3(c.dir.x, c.dir.y, c.dir.z), 60);
      this.camera.position.lerp(this.adsPos, this.ads);
      this.look.lerp(this.adsLook, this.ads);
    }
    if (camOn() && game.state.dialog && !snap && this.ads < 0.2) { // ==== GROK ==== talk from the side
      const npc = game.state.npcs.find((n) => n.id === game.state.dialog!.npcId);
      if (npc) {
        const t = talkClear(head.x, head.y, head.z, npc.x, npc.z, this.cover);
        this.talkAt.set(t.x, t.y, t.z);
        this.talkLook.set(t.lx, t.ly, t.lz);
        this.camera.position.lerp(this.talkAt, 0.08);
        this.look.lerp(this.talkLook, 0.08);
      }
    }
    this.camera.lookAt(this.look);
  }
}

/** Per-instance material clone on first use so fading one villager never fades the shared material. */
export function setBodyOpacity(root: THREE.Object3D, opacity: number): void {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || Array.isArray(m.material)) return;
    let mat = m.material as THREE.Material & { opacity: number; transparent: boolean; depthWrite: boolean };
    if (opacity >= 0.99 && !m.userData.fadeClone) return;
    if (!m.userData.fadeClone) {
      mat = mat.clone() as typeof mat;
      m.material = mat;
      m.userData.fadeClone = true;
    }
    mat.transparent = opacity < 0.99;
    mat.opacity = opacity;
    mat.depthWrite = opacity > 0.9;
  });
}
