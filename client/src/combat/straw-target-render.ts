/**
 * S-fbd6b06 — the village straw targets (shared/combat/straw-target.ts) in the world: a round straw bale on two legs with
 * painted rings (white / red / gold bull) facing the village centre. A hit (fx `straw:hit`) makes it rock for a moment.
 * Built once per target, hidden beyond DRAW_M. Three.js only here; the shared module decides where and what counts.
 */
import * as THREE from 'three';
import type { GameState } from '../../../shared/types.ts';
import { STRAW, strawSpots, type StrawTarget } from '../../../shared/combat/straw-target.ts';

export const DRAW_M = 90;
export const strawRenderStats = { targets: 0, visible: 0, rocks: 0, list: [] as Array<{ x: number; y: number; z: number; yaw: number }> };

function faceTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  if (!g) return null;
  const ring = (r: number, col: string) => { g.fillStyle = col; g.beginPath(); g.arc(64, 64, r, 0, Math.PI * 2); g.fill(); };
  ring(64, '#d9b35a'); // straw edge
  ring(58, '#f4efe2');
  ring(58 * (STRAW.inner / STRAW.faceR) + 4, '#c8402f');
  ring(58 * (STRAW.inner / STRAW.faceR) - 4, '#f4efe2');
  ring(58 * (STRAW.bull / STRAW.faceR), '#f2c230');
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class StrawTargets {
  private readonly scene: THREE.Scene;
  private readonly heightAt: (x: number, z: number) => number;
  private readonly made = new Map<string, { g: THREE.Group; t: StrawTarget; rock: number }>();
  private readonly baleGeo = new THREE.CylinderGeometry(STRAW.faceR, STRAW.faceR, 0.32, 24);
  private readonly legGeo = new THREE.BoxGeometry(0.07, 1.1, 0.07);
  private readonly strawMat = new THREE.MeshLambertMaterial({ color: 0xd9b35a });
  private readonly woodMat = new THREE.MeshLambertMaterial({ color: 0x6b4a2b });
  private readonly faceMat: THREE.MeshLambertMaterial;
  private readonly faceGeo = new THREE.CircleGeometry(STRAW.faceR * 0.97, 32);

  constructor(scene: THREE.Scene, heightAt: (x: number, z: number) => number) {
    this.scene = scene;
    this.heightAt = heightAt;
    const tex = faceTexture();
    this.faceMat = new THREE.MeshLambertMaterial(tex ? { map: tex } : { color: 0xf4efe2 });
  }

  private build(t: StrawTarget): THREE.Group {
    const g = new THREE.Group();
    g.name = 'b1-straw-target';
    const bale = new THREE.Mesh(this.baleGeo, this.strawMat);
    bale.rotation.x = Math.PI / 2; // the round faces look along the group's +z
    bale.position.y = STRAW.faceH;
    g.add(bale);
    for (const s of [1, -1]) {
      const face = new THREE.Mesh(this.faceGeo, this.faceMat);
      face.position.set(0, STRAW.faceH, 0.165 * s);
      if (s < 0) face.rotation.y = Math.PI;
      g.add(face);
      const leg = new THREE.Mesh(this.legGeo, this.woodMat);
      leg.position.set(0.32 * s, 0.55, -0.12);
      leg.rotation.x = 0.12;
      g.add(leg);
    }
    g.position.set(t.x, this.heightAt(t.x, t.z), t.z);
    g.rotation.y = t.yaw;
    this.scene.add(g);
    return g;
  }

  /** A hit near (x, z): the nearest target rocks. */
  hit(x: number, z: number): void {
    let best: { rock: number } | null = null;
    let bd = 2;
    for (const m of this.made.values()) {
      const d = Math.hypot(m.t.x - x, m.t.z - z);
      if (d < bd) { bd = d; best = m; }
    }
    if (best) { best.rock = 0.5; strawRenderStats.rocks++; }
  }

  update(state: GameState, dt: number): void {
    const spots = strawSpots(state, this.heightAt);
    for (const t of spots) {
      if (this.made.has(t.v)) continue;
      const g = this.build(t);
      this.made.set(t.v, { g, t, rock: 0 });
      strawRenderStats.list.push({ x: t.x, y: g.position.y, z: t.z, yaw: t.yaw });
    }
    strawRenderStats.targets = this.made.size;
    const p = state.player.position;
    let vis = 0;
    for (const m of this.made.values()) {
      const on = Math.hypot(m.t.x - p.x, m.t.z - p.z) < DRAW_M;
      m.g.visible = on;
      if (on) vis++;
      if (m.rock > 0) {
        m.rock = Math.max(0, m.rock - dt);
        m.g.rotation.x = Math.sin(m.rock * 40) * 0.08 * (m.rock / 0.5);
      } else m.g.rotation.x = 0;
    }
    strawRenderStats.visible = vis;
  }
}
