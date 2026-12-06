/**
 * COMBAT RANGED-1 R1 — hold Fire to spin the sling, release to throw (docs/combat/RANGED-1.md §3).
 *
 * Input: the HUD's Fire buttons set `controls.fireHeld` (Lead, d4fb3cf). With the sling in hand, Fire down starts the
 * spin (`aim` on: the shared ranged clock) and Fire up throws (`fire`, then `aim` off). The press `fire` the HUD sends on
 * pointer-down is a no-op for the sling while it is not spinning (create-game needs `aiming`). The old way still works:
 * hold Aim, tap Fire.
 * Visual: a cord loop over the head with the pouch going round, radius growing with the spin charge; the cord turns warm
 * white inside the perfect window. Sound: the release keeps the existing throw sound (fx `throw`); the spin whoosh
 * waits for a real CC0 recording (audio lane), and `slingStats` exposes the spin for it.
 */
import * as THREE from 'three';
import type { GameState } from '../../../shared/types.ts';
import { rangedHeld } from '../../../shared/combat/ranged.ts';
import { SLING, inPerfect, masteryOf, spinCharge } from '../../../shared/combat/sling-spin.ts';
import { registerCombatLayer } from './layers';
import { slingInput, type Cmd } from './sling-input';


/** For tests / e2e (`__tfB1.sling`). */
export const slingStats = { spinning: false, p: 0, perfect: false, throws: 0, spins: 0, frames: 0 };

const SEG = 40;

export class SlingCharge {
  private command: ((c: Cmd) => void) | null = null;
  private held: () => boolean = () => false;
  private prev = false;
  private readonly group = new THREE.Group();
  private readonly cord: THREE.LineLoop;
  private readonly pouch: THREE.Mesh;
  private readonly fwd = new THREE.Vector3();
  private readonly right = new THREE.Vector3();
  private readonly cordMat = new THREE.LineBasicMaterial({ color: 0x8a6a44, transparent: true, opacity: 0.85 });

  constructor(scene: THREE.Scene) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SEG * 3), 3));
    this.cord = new THREE.LineLoop(g, this.cordMat);
    this.pouch = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), new THREE.MeshLambertMaterial({ color: 0x77736b }));
    this.group.add(this.cord, this.pouch);
    this.group.visible = false;
    this.group.name = 'combat:sling';
    scene.add(this.group);
    registerCombatLayer(this.group);
  }

  /** main.ts hook: how to send commands and whether a Fire button is held. */
  bind(command: (c: Cmd) => void, held: () => boolean): void {
    this.command = command;
    this.held = held;
  }

  update(state: GameState, cam?: THREE.Camera): void {
    const tool = state.hotbar[state.hotbarIndex];
    const sling = tool === 'sling';
    const held = this.held();
    const cmds = slingInput(this.prev, held, sling, state.player.aiming, !!state.panel);
    for (const c of cmds) {
      if (c.type === 'aim' && c.on) slingStats.spins++;
      if (c.type === 'fire') slingStats.throws++;
      this.command?.(c);
    }
    this.prev = held && sling;
    const t = sling && state.player.aiming ? rangedHeld(state) : -1;
    slingStats.spinning = t >= 0;
    this.group.visible = t >= 0;
    if (t < 0) {
      slingStats.p = 0;
      slingStats.perfect = false;
      return;
    }
    slingStats.frames++;
    const m = masteryOf(state, state.activeId, 'sling');
    const p = spinCharge(t);
    const perfect = inPerfect(t, m);
    slingStats.p = p;
    slingStats.perfect = perfect;
    // Aiming puts the camera at the shoulder: the loop is drawn where the right hand spins it, in front of the camera
    // (0.75 m ahead, 0.3 m right, 0.12 m down), level with the ground. Without a camera: over the head.
    const r = (0.05 + 0.09 * Math.min(1, t / SLING.min) * (0.4 + 0.6 * p)) * (cam ? 1 : 3);
    if (cam) {
      cam.getWorldDirection(this.fwd);
      this.right.set(-this.fwd.z, 0, this.fwd.x).normalize();
      this.group.position.copy(cam.position).addScaledVector(this.fwd, 0.75).addScaledVector(this.right, 0.3);
      this.group.position.y -= 0.12;
    } else {
      const pos = state.player.position;
      this.group.position.set(pos.x, pos.y + 1.95, pos.z);
    }
    // the cord: an ellipse slightly tilted (the arm swings it), drawn as a loop
    const arr = (this.cord.geometry.getAttribute('position') as THREE.BufferAttribute).array as Float32Array;
    for (let i = 0; i < SEG; i++) {
      const a = (i / SEG) * Math.PI * 2;
      arr[i * 3] = Math.cos(a) * r;
      arr[i * 3 + 1] = Math.sin(a) * r * 0.18;
      arr[i * 3 + 2] = Math.sin(a) * r;
    }
    this.cord.geometry.getAttribute('position').needsUpdate = true;
    const phase = ((t % SLING.loop) / SLING.loop) * Math.PI * 2;
    this.pouch.position.set(Math.cos(phase) * r, Math.sin(phase) * r * 0.18, Math.sin(phase) * r);
    this.cordMat.color.setHex(perfect ? 0xfff2c8 : 0x8a6a44);
    this.cordMat.opacity = perfect ? 1 : 0.6 + 0.3 * p;
  }

  dispose(): void {
    this.group.removeFromParent();
    this.cord.geometry.dispose();
    this.cordMat.dispose();
    this.pouch.geometry.dispose();
    (this.pouch.material as THREE.Material).dispose();
  }
}
