/**
 * GFX-18 (ITEMS/GFX): draws build-damage-model.ts. One InstancedMesh per damage stage (at most 3 draws), unit quads
 * placed over the faces of damaged walls, doors, gates and crates. The textures are painted once on canvases (no new
 * asset files): 1 weathering streaks running down from the top and grime splashed up from the ground; 2 the same plus
 * cracks; 3 plus broken-out holes with splintered edges. The colour per instance is a darkened wood brown or a damp,
 * mossy stone grey, so one texture serves both. Lit like the building (MeshStandardMaterial), no depth write, polygon
 * offset against z-fighting. Re-laid out only when a piece near the focus changes stage, place or door state (checked
 * every 0.25 s). Off with ?bdamage=0. QA readout: window.__tfBuildDamage.
 */
import * as THREE from 'three';
import { damageKey, damageLayout, type DamageQuad, type DamageState } from './build-damage-model.ts';

export function buildDamageOn(search = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('bdamage') !== '0';
}

const TINT: Record<string, number> = { wood: 0x3e3022, stone: 0x26301c, metal: 0x5a3420 };

function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

/** Paints one stage's texture (white shapes with alpha; the instance colour tints them). */
export function paintDamage(stage: 1 | 2 | 3, size = 256): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const r = rng(1234 + stage);
  // Weathering: streaks down from the top edge, grime up from the bottom edge.
  for (let i = 0; i < 26; i++) {
    const x = r() * size, len = size * (0.2 + r() * (0.25 + stage * 0.1)), wdt = 3 + r() * 9;
    const grd = g.createLinearGradient(0, 0, 0, len);
    grd.addColorStop(0, `rgba(255,255,255,${0.5 + stage * 0.1})`);
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(x, 0, wdt, len);
  }
  const grime = g.createLinearGradient(0, size, 0, size * (0.62 - stage * 0.06));
  grime.addColorStop(0, `rgba(255,255,255,${0.7 + stage * 0.1})`);
  grime.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grime;
  g.fillRect(0, size * 0.3, size, size * 0.7);
  for (let i = 0; i < 90 * stage; i++) {
    g.fillStyle = `rgba(255,255,255,${0.15 + r() * 0.35})`;
    const y = size * (0.55 + r() * 0.45);
    g.beginPath();
    g.arc(r() * size, y, 1 + r() * 4, 0, Math.PI * 2);
    g.fill();
  }
  if (stage >= 2) {
    // Cracks: jagged lines with a branch or two.
    g.strokeStyle = 'rgba(255,255,255,0.95)';
    g.lineCap = 'round';
    const crack = (x: number, y: number, ang: number, len: number, wdt: number, depth: number) => {
      g.lineWidth = wdt;
      g.beginPath();
      g.moveTo(x, y);
      let cx = x, cy = y;
      const steps = 6 + Math.floor(r() * 5);
      for (let k = 0; k < steps; k++) {
        ang += (r() - 0.5) * 0.9;
        cx += Math.cos(ang) * (len / steps);
        cy += Math.sin(ang) * (len / steps);
        g.lineTo(cx, cy);
        if (depth > 0 && r() < 0.25) crack(cx, cy, ang + (r() < 0.5 ? 0.8 : -0.8), len * 0.45, wdt * 0.6, depth - 1);
      }
      g.stroke();
    };
    for (let i = 0; i < (stage === 2 ? 6 : 9); i++) crack(r() * size, r() * size * 0.5, Math.PI * (0.3 + r() * 0.4), size * (0.3 + r() * 0.35), 4, 2);
  }
  if (stage === 3) {
    // Broken-out holes: dark, ragged, with lighter splinter rims.
    for (let i = 0; i < 3; i++) {
      const cx = size * (0.2 + r() * 0.6), cy = size * (0.25 + r() * 0.5), rad = size * (0.06 + r() * 0.07);
      const pts: [number, number][] = [];
      for (let k = 0; k < 11; k++) {
        const a = (k / 11) * Math.PI * 2, rr = rad * (0.55 + r() * 0.7);
        pts.push([cx + Math.cos(a) * rr * 1.3, cy + Math.sin(a) * rr]);
      }
      // splinters: thin spikes out of the rim, half transparent (shaded wood round the break)
      g.fillStyle = 'rgba(255,255,255,0.5)';
      for (const [x, y] of pts) {
        const a = Math.atan2(y - cy, x - cx) + (r() - 0.5) * 0.6, len = rad * (0.35 + r() * 0.6), wd = rad * 0.12;
        g.beginPath();
        g.moveTo(x - Math.sin(a) * wd, y + Math.cos(a) * wd);
        g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
        g.lineTo(x + Math.sin(a) * wd, y - Math.cos(a) * wd);
        g.fill();
      }
      g.fillStyle = 'rgba(255,255,255,1)';
      g.beginPath();
      pts.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.closePath();
      g.fill();
    }
  }
  return c;
}

/** Hole interiors (stage 3) must read near black: a second, darker texture would cost a draw, so stage 3 is simply tinted darker. */
const STAGE_DARK = [1, 1, 0.85, 0.55];

export class BuildDamage {
  private on = buildDamageOn();
  readonly group = new THREE.Group();
  private meshes: THREE.InstancedMesh[] = [];
  private key = '';
  private next = 0;
  /** e2e: quads drawn per stage [_, weathered, cracked, broken] and the last layout. */
  counts = [0, 0, 0, 0];
  quads: DamageQuad[] = [];

  constructor(scene: THREE.Object3D) {
    this.group.name = 'build-damage';
    if (!this.on) return;
    (globalThis as { __tfBuildDamage?: BuildDamage }).__tfBuildDamage = this;
    scene.add(this.group);
  }

  private build(): void {
    const geo = new THREE.PlaneGeometry(1, 1);
    for (const stage of [1, 2, 3] as const) {
      const tex = new THREE.CanvasTexture(paintDamage(stage));
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      const mat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 1, metalness: 0, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      const m = new THREE.InstancedMesh(geo, mat, 96);
      m.name = `build-damage-${stage}`;
      m.count = 0;
      m.frustumCulled = false;
      m.raycast = () => {};
      m.renderOrder = 2;
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(96 * 3), 3);
      this.meshes.push(m);
      this.group.add(m);
    }
  }

  /** Once a frame (cheap: the key is checked at most every 0.25 s). */
  sync(state: DamageState, focus: { x: number; z: number }, now = performance.now()): void {
    if (!this.on || now < this.next) return;
    this.next = now + 250;
    const key = damageKey(state.builds ?? [], focus);
    if (key === this.key) return;
    this.key = key;
    if (!this.meshes.length && key) this.build();
    const quads = damageLayout(state.builds ?? [], focus);
    this.quads = quads;
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    const n = [0, 0, 0, 0];
    for (const q of quads) {
      const m = this.meshes[q.stage - 1];
      if (!m) continue;
      const i = n[q.stage]!++;
      dummy.position.set(q.x, q.y, q.z);
      if (q.up) dummy.rotation.set(-Math.PI / 2, q.yaw, 0, 'YXZ'); // GFX-42a: a level bench top
      else dummy.rotation.set(0, q.yaw, 0, 'XYZ');
      dummy.scale.set(q.flip ? -q.w : q.w, q.h, 1);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      col.setHex(TINT[q.mat] ?? TINT.wood!).multiplyScalar(STAGE_DARK[q.stage]! * (q.up ? 0.6 : 1)); // a lit bench top needs a darker grime to read
      m.setColorAt(i, col);
    }
    this.meshes.forEach((m, k) => {
      m.count = n[k + 1]!;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    });
    this.counts = n;
  }
}
