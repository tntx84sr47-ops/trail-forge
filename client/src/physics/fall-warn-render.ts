/**
 * WORLD W33 (S-7a91b78): draws shared/world/fall-warn.ts zones — a translucent orange strip on the ground from the
 * stump to where the crown will land, with a pulsing edge. Child / toddler profiles only (the caller decides).
 * 'soon' (one chop or so left) pulses slowly; 'falling' is brighter and lingers ~1.2 s after the log lands.
 * A small pool of strips (4); each follows the ground (heightAt per segment), so slopes do not hide it.
 * W35: a kid standing inside a strip gets a big, calm "Step aside — the tree falls here" chip (text, no sound).
 */
import * as THREE from 'three';
import type { GameState } from '../../../shared/types.ts';
import { fallZones, inFallZone, type FallZone } from '../../../shared/world/fall-warn.ts';
import { getLocale } from '../i18n';

const SEG = 10;
const HALF_W = 1.1;
const LINGER = 1.2;
const POOL = 4;

interface Strip {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  id: string;
  /** Seconds since the zone stopped being reported (linger fade). */
  gone: number;
  kind: FallZone['kind'];
}

export class FallWarnRender {
  private readonly strips: Strip[] = [];
  private t = 0;
  /** W35: the "step aside" chip, and how long ago the kid was last inside a strip. */
  private readonly chip: HTMLDivElement;
  private outside = 99;
  private readonly heightAt: (x: number, z: number) => number;
  constructor(scene: THREE.Scene, heightAt: (x: number, z: number) => number) {
    this.heightAt = heightAt;
    this.chip = document.createElement('div');
    this.chip.id = 'tf-fall-aside';
    this.chip.hidden = true;
    Object.assign(this.chip.style, {
      position: 'fixed',
      left: '50%',
      top: '22%',
      transform: 'translateX(-50%)',
      zIndex: '30',
      pointerEvents: 'none',
      padding: '10px 18px',
      borderRadius: '14px',
      background: 'rgba(255,122,0,.92)',
      border: '3px solid #fff3e0',
      color: '#fff',
      font: '800 20px system-ui',
      textShadow: '0 1px 2px rgba(0,0,0,.45)',
      boxShadow: '0 3px 10px rgba(0,0,0,.35)',
      whiteSpace: 'nowrap',
    } satisfies Partial<CSSStyleDeclaration>);
    document.body.append(this.chip);
    for (let i = 0; i < POOL; i++) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((SEG + 1) * 2 * 3), 3));
      const idx: number[] = [];
      for (let s = 0; s < SEG; s++) idx.push(s * 2, s * 2 + 1, s * 2 + 2, s * 2 + 1, s * 2 + 3, s * 2 + 2);
      g.setIndex(idx);
      const mat = new THREE.MeshBasicMaterial({ color: 0xff7a1a, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
      const mesh = new THREE.Mesh(g, mat);
      mesh.name = 'fall-warn';
      mesh.frustumCulled = false;
      mesh.renderOrder = 2;
      mesh.visible = false;
      scene.add(mesh);
      this.strips.push({ mesh, mat, id: '', gone: LINGER, kind: 'soon' });
    }
  }

  /** W35: is the "step aside" chip up (e2e / QA). */
  get aside(): boolean {
    return !this.chip.hidden;
  }

  /** How many strips are on screen (e2e / QA). */
  get shown(): number {
    return this.strips.filter((s) => s.mesh.visible).length;
  }

  update(state: GameState, dt: number, on: boolean): void {
    this.t += dt;
    const zones = on ? fallZones(state, state.player.position) : [];
    // W35: inside a strip → the chip; it stays ~1 s after stepping out so it does not flicker at the edge
    const me = state.player.position;
    this.outside = zones.some((z) => inFallZone(z, me.x, me.z, HALF_W)) ? 0 : this.outside + dt;
    const show = on && this.outside < 1;
    if (show && this.chip.hidden) this.chip.textContent = getLocale() === 'ru' ? '🌲 Отойди в сторону — дерево упадёт сюда!' : '🌲 Step aside — the tree falls here!';
    this.chip.hidden = !show;
    const want = new Map(zones.map((z) => [z.id, z]));
    // a tree that started falling keeps its strip (tree id → its log has another id): match by stump
    for (const s of this.strips) {
      if (!s.id) continue;
      if (want.has(s.id)) continue;
      const pos = s.mesh.userData.stump as { x: number; z: number } | undefined;
      const log = pos && zones.find((z) => z.kind === 'falling' && Math.hypot(z.sx - pos.x, z.sz - pos.z) < 0.01 && !this.strips.some((o) => o.id === z.id));
      if (log) {
        s.id = log.id;
        this.shape(s, log); // the real fall direction (the cutter may have stepped)
        continue;
      }
      s.gone += dt;
    }
    for (const z of zones) {
      let s = this.strips.find((x) => x.id === z.id);
      if (!s) s = this.strips.find((x) => !x.id || x.gone >= LINGER);
      if (!s) break;
      if (s.id !== z.id) this.shape(s, z);
      else if (s.kind !== z.kind) s.kind = z.kind;
      s.id = z.id;
      s.gone = 0;
    }
    for (const s of this.strips) {
      if (!s.id || s.gone >= LINGER || !on) {
        s.mesh.visible = false;
        s.id = '';
        continue;
      }
      const fade = 1 - s.gone / LINGER;
      const pulse = s.kind === 'falling' ? 0.85 + 0.12 * Math.sin(this.t * 14) : 0.72 + 0.13 * Math.sin(this.t * 5);
      s.mat.opacity = pulse * fade;
      s.mat.color.setHex(s.kind === 'falling' ? 0xff3a10 : 0xff7a00);
      s.mesh.visible = true;
    }
  }

  private shape(s: Strip, z: FallZone): void {
    const a = s.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    const ux = Math.sin(z.yaw);
    const uz = Math.cos(z.yaw);
    // perpendicular (right of the fall direction)
    const px = uz;
    const pz = -ux;
    for (let i = 0; i <= SEG; i++) {
      const d = (z.len * i) / SEG;
      // narrow at the stump, widest where the crown lands
      const w = HALF_W * (0.45 + 0.55 * (i / SEG));
      for (let k = 0; k < 2; k++) {
        const sgn = k === 0 ? -1 : 1;
        const x = z.sx + ux * d + px * w * sgn;
        const zz = z.sz + uz * d + pz * w * sgn;
        a.setXYZ(i * 2 + k, x, this.heightAt(x, zz) + 0.15, zz);
      }
    }
    a.needsUpdate = true;
    s.mesh.geometry.computeBoundingSphere();
    s.mesh.userData.stump = { x: z.sx, z: z.sz };
    s.kind = z.kind;
  }
}
