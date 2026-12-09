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
import { drawFrac, isBow, steadiness } from '../../../shared/combat/bow-draw.ts';
import { aimFriction, autoRefire, autoRelease, canRecharge, targetAngle } from '../../../shared/combat/aim-assist.ts';
import { registerCombatLayer } from './layers';
import { slingInput, type Cmd } from './sling-input';
import { AimIdle } from './aim-idle'; // S-90dc1cf


/** For tests / e2e (`__tfB1.sling`). */
export const slingStats = { spinning: false, p: 0, perfect: false, throws: 0, spins: 0, frames: 0, drawing: false, d: 0, steady: 1, looses: 0, auto: 0, friction: 1, frictionFrames: 0, held: false, angle: -1, assistOff: false };
// K1: `assistOff` (e2e only) turns the touch assist off — no friction, no auto release / refire — to measure touch with vs without it.

const SEG = 40;

export class SlingCharge {
  private command: ((c: Cmd) => void) | null = null;
  private held: () => boolean = () => false;
  private prev = false;
  private prevRaw = false;
  private autoCd = 0;
  private onFor = 0;
  private readonly aimIdle = new AimIdle(); // S-90dc1cf
  private readonly group = new THREE.Group();
  private readonly cord: THREE.LineLoop;
  private readonly pouch: THREE.Mesh;
  private readonly bow = new THREE.Group();
  private readonly bowString: THREE.Line;
  private readonly stringMat = new THREE.LineBasicMaterial({ color: 0xe8dcc0 });
  private readonly fwd = new THREE.Vector3();
  private readonly right = new THREE.Vector3();
  private readonly cordMat = new THREE.LineBasicMaterial({ color: 0x8a6a44, transparent: true, opacity: 0.85 });

  constructor(scene: THREE.Scene) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SEG * 3), 3));
    this.cord = new THREE.LineLoop(g, this.cordMat);
    this.pouch = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 6), new THREE.MeshLambertMaterial({ color: 0xc5a47c }));
    this.group.add(this.cord, this.pouch);
    this.group.visible = false;
    this.group.name = 'combat:sling';
    scene.add(this.group);
    registerCombatLayer(this.group);
    // R2 bow: a wooden arc (limbs) and a string pulled back to the nock point
    const limb: number[] = [];
    for (let i = 0; i <= 16; i++) {
      const a = -0.9 + (1.8 * i) / 16;
      limb.push(0, (Math.sin(a) / Math.sin(0.9)) * 0.15, ((Math.cos(a) - Math.cos(0.9)) / (1 - Math.cos(0.9))) * 0.03); // +z = towards the target
    }
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.Float32BufferAttribute(limb, 3));
    this.bow.add(new THREE.Line(lg, new THREE.LineBasicMaterial({ color: 0x6b4423 })));
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
    this.bowString = new THREE.Line(sg, this.stringMat);
    this.bow.add(this.bowString);
    this.bow.visible = false;
    this.bow.name = 'combat:bow';
    scene.add(this.bow);
    registerCombatLayer(this.bow);
  }

  /** main.ts hook: how to send commands and whether a Fire button is held. */
  bind(command: (c: Cmd) => void, held: () => boolean): void {
    this.command = command;
    this.held = held;
  }

  /** R3 (a): touch look multiplier this frame (main.ts scales the eased finger delta by it). */
  friction(state: GameState): number {
    const f = slingStats.assistOff ? 1 : aimFriction(state, 'touch');
    if (slingStats.held || f < 1) slingStats.angle = (targetAngle(state) * 180) / Math.PI; // degrees, for e2e
    slingStats.friction = f;
    if (f < 1) slingStats.frictionFrames++;
    return f;
  }

  update(state: GameState, cam?: THREE.Camera, dt = 1 / 60): void {
    const tool = state.hotbar[state.hotbarIndex];
    const sling = tool === 'sling' || isBow(tool); // RANGED-1: both charge on hold
    const held = this.held();
    slingStats.held = held;
    // K2: how long the dot has sat on a target (auto release waits SETTLE_S), and touch releases ask for the lead
    this.onFor = state.aimTargetId ? this.onFor + dt : 0;
    const touchNow = typeof document !== 'undefined' && document.documentElement.dataset.input === 'touch';
    const lead = (c: Cmd): Cmd => (c.type === 'fire' && touchNow ? { type: 'fire', lead: 1 } : c);
    const cmds = slingInput(this.prev, held, sling, state.player.aiming, !!state.panel).map(lead);
    for (const c of cmds) {
      if (c.type === 'aim' && c.on) slingStats.spins++;
      if (c.type === 'fire') { if (isBow(tool)) slingStats.looses++; else slingStats.throws++; }
      this.command?.(c);
    }
    // R3 (b) run-and-shoot: Fire kept held — let a charge go at its best moment and start the next one, or refire a
    // blowpipe / net at its cadence, while the dot is on a target (the server checks every shot as usual)
    this.autoCd = Math.max(0, this.autoCd - dt);
    if (held && this.prevRaw && !cmds.length && this.autoCd <= 0 && !state.panel && !slingStats.assistOff) {
      const auto: Cmd[] = sling && state.player.aiming && autoRelease(state, this.onFor) ? [lead({ type: 'fire' }), { type: 'aim', on: false }]
        : sling && canRecharge(state) ? [{ type: 'aim', on: true }]
        : !sling && autoRefire(state) ? [{ type: 'fire' }] : [];
      for (const c of auto) {
        if (c.type === 'fire') { slingStats.auto++; if (isBow(tool)) slingStats.looses++; else if (tool === 'sling') slingStats.throws++; }
        this.command?.(c);
      }
      if (auto.length) this.autoCd = 0.15;
    }
    // S-90dc1cf: a kept aim with nothing happening for 20 s is let go (battery)
    if (this.aimIdle.tick(state.player.aiming, state.player.yaw, state.player.pitch, slingStats.throws + slingStats.looses + slingStats.auto + state.projectiles.length, held, !!state.panel, performance.now() / 1000)) this.command?.({ type: 'aim', on: false });
    this.prev = held && sling;
    this.prevRaw = held;
    const held2 = sling && state.player.aiming ? rangedHeld(state) : -1;
    this.updateBow(state, isBow(tool) ? held2 : -1, cam);
    const t = isBow(tool) ? -1 : held2;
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

  /** R2: the drawn bow in front of the camera (left hand), the string pulled back by the draw; warm when steady, red when shaking. */
  private updateBow(state: GameState, t: number, cam?: THREE.Camera): void {
    slingStats.drawing = t >= 0;
    this.bow.visible = t >= 0 && !!cam;
    if (t < 0 || !cam) {
      slingStats.d = 0;
      slingStats.steady = 1;
      return;
    }
    const m = masteryOf(state, state.activeId, 'bow');
    const d = drawFrac(t, m);
    const st = steadiness(t, m);
    slingStats.d = d;
    slingStats.steady = st;
    cam.getWorldDirection(this.fwd);
    this.right.set(-this.fwd.z, 0, this.fwd.x).normalize();
    this.bow.position.copy(cam.position).addScaledVector(this.fwd, 0.6).addScaledVector(this.right, -0.16);
    this.bow.position.y -= 0.08;
    this.bow.lookAt(this.bow.position.x + this.fwd.x, this.bow.position.y + this.fwd.y, this.bow.position.z + this.fwd.z);
    // a little tremble when the arm shakes
    if (st > 1) this.bow.position.y += Math.sin(t * 40) * 0.004 * (st - 1) * 4;
    const arr = (this.bowString.geometry.getAttribute('position') as THREE.BufferAttribute).array as Float32Array;
    const top = 0.15;
    arr.set([0, top, 0, 0, 0, -0.11 * d, 0, -top, 0]); // the nock pulled back towards the archer
    this.bowString.geometry.getAttribute('position').needsUpdate = true;
    this.stringMat.color.setHex(st > 1.02 ? 0xff6a50 : st < 0.56 ? 0xfff6d8 : 0xe8dcc0);
  }

  dispose(): void {
    this.bow.removeFromParent();
    this.stringMat.dispose();
    this.group.removeFromParent();
    this.cord.geometry.dispose();
    this.cordMat.dispose();
    this.pouch.geometry.dispose();
    (this.pouch.material as THREE.Material).dispose();
  }
}
