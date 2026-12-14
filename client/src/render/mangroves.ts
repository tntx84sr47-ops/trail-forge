/**
 * GFX-MANGROVES (LIVEOPS, placement in mangroves-model.ts): red mangroves along the Warm Coast river and round its sea end
 * on Florida v2 worlds. One merged vertex-coloured tree (stilt prop roots arching down into the mud and water, a short
 * trunk, dense low glossy crowns) drawn as one InstancedMesh: 1 draw, only the trees within REACH of the camera (the set is
 * refreshed when the camera has moved REFRESH metres). Yaw, size and a crown tint vary per tree. Visual only (no collision,
 * no raycast), like landmarks-live. ?mangroves=0 off.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Game } from '@shared/types.ts';
import { createHeightContext } from '@shared/terrain.ts';
import { hash01, MAP_ID, mangroveSpots, mangrovesOn, nearTrees, type Mangrove, type MangroveEnv } from './mangroves-model.ts';

const REACH = 260;
const REFRESH = 25;
const BARK = new THREE.Color(0x6e6151);
const BARK_WET = new THREE.Color(0x3f382f);
const LEAF = new THREE.Color(0x2f5a2a);
const LEAF_HI = new THREE.Color(0x4a7a39);

function painted(g: THREE.BufferGeometry, col: (y: number, i: number) => THREE.Color): THREE.BufferGeometry {
  const g2 = g.index ? g.toNonIndexed() : g;
  const pos = g2.attributes.position!;
  const c = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) { const k = col(pos.getY(i), i); c.set([k.r, k.g, k.b], i * 3); }
  g2.setAttribute('color', new THREE.BufferAttribute(c, 3));
  for (const k of Object.keys(g2.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'color') g2.deleteAttribute(k);
  return g2;
}

/** One mangrove, base at the ground (y 0), ~5 m tall: roots below 1.8 m, crown from ~3 m. */
export function mangroveGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const bark = (y: number) => (y < 0.35 ? BARK_WET : BARK); // the tide line darkens the roots
  const ROOTS = 9;
  for (let k = 0; k < ROOTS; k++) {
    const a = (k / ROOTS) * Math.PI * 2 + hash01(k, 3) * 0.5;
    const R = 1.5 + 1.1 * hash01(k, 5);
    const top = 1.5 + 0.5 * hash01(k, 7);
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(Math.cos(a) * 0.18, top, Math.sin(a) * 0.18),
      new THREE.Vector3(Math.cos(a) * R * 0.75, top + 0.55, Math.sin(a) * R * 0.75),
      new THREE.Vector3(Math.cos(a) * R, -0.5, Math.sin(a) * R),
    );
    parts.push(painted(new THREE.TubeGeometry(curve, 6, 0.055 + 0.02 * hash01(k, 9), 4, false), bark));
  }
  parts.push(painted(new THREE.CylinderGeometry(0.15, 0.22, 1.9, 6).translate(0, 2.55, 0), bark)); // trunk
  for (let k = 0; k < 3; k++) { // two or three main branches into the crown
    const a = (k / 3) * Math.PI * 2 + 0.4;
    const b = new THREE.CylinderGeometry(0.05, 0.09, 1.6, 4).translate(0, 0.8, 0);
    b.rotateZ(0.7).rotateY(a).translate(0, 3.2, 0);
    parts.push(painted(b, bark));
  }
  const blobs: [number, number, number, number, number][] = [ // x, y, z, radius, detail
    [0, 4.0, 0, 1.7, 1], [1.1, 3.6, 0.5, 1.2, 1], [-0.9, 3.7, -0.7, 1.25, 1], [0.3, 3.5, -1.2, 1.0, 0], [-0.6, 3.4, 1.1, 1.0, 0],
  ];
  blobs.forEach(([x, y, z, r, d], bi) => {
    const g = new THREE.IcosahedronGeometry(r, d).scale(1.25, 0.72, 1.25).translate(x, y, z);
    parts.push(painted(g, (yy, i) => (yy > y + r * 0.2 || hash01(bi, i) > 0.7 ? LEAF_HI : LEAF)));
  });
  const g = mergeGeometries(parts, false)!;
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

export class Mangroves {
  /** For specs (window.__tfMangroves). */
  readonly info = { total: 0, drawn: 0, hidden: false, trees: [] as Mangrove[] };
  readonly mesh: THREE.InstancedMesh;
  private on: boolean;
  private key = '';
  private all: Mangrove[] = [];
  private last = { x: 1e9, z: 1e9 };
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private lq = new THREE.Quaternion();
  private ax = new THREE.Vector3();
  private v = new THREE.Vector3();
  private sc = new THREE.Vector3();
  private col = new THREE.Color();
  private static readonly UP = new THREE.Vector3(0, 1, 0);

  constructor(scene: THREE.Scene, search: string) {
    this.on = mangrovesOn(search);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.0 });
    this.mesh = new THREE.InstancedMesh(mangroveGeometry(), mat, 180);
    this.mesh.name = 'tf-mangroves';
    this.mesh.count = 0;
    this.mesh.visible = false;
    this.mesh.castShadow = false; // phone budget: no extra shadow-pass draw
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false; // instances spread over 2 × REACH; the bounding sphere of the base tree would cull them all
    this.mesh.raycast = () => undefined;
    if (this.on) {
      scene.add(this.mesh);
      (window as unknown as { __tfMangroves?: unknown }).__tfMangroves = this.info;
    }
  }

  update(game: Game, cam: THREE.Vector3): void {
    if (!this.on) return;
    const st = game.state;
    const key = `${st.seed}|${st.mapId}|${st.worldV ?? 1}`;
    if (key !== this.key) {
      this.key = key;
      this.all = [];
      if (st.mapId === MAP_ID && st.worldV === 2) {
        const w2 = createHeightContext(st.seed, st.mapId, 2).world2;
        if (w2) this.all = mangroveSpots(w2 as unknown as MangroveEnv, st.seed);
      }
      this.info.total = this.all.length;
      this.info.trees = this.all;
      this.last = { x: 1e9, z: 1e9 };
    }
    this.mesh.visible = this.all.length > 0 && !this.info.hidden;
    if (!this.all.length) { this.info.drawn = 0; return; }
    if (Math.hypot(cam.x - this.last.x, cam.z - this.last.z) < REFRESH) return;
    this.last = { x: cam.x, z: cam.z };
    const near = nearTrees(this.all, cam.x, cam.z, REACH).slice(0, this.mesh.instanceMatrix.count);
    near.forEach((t, i) => {
      this.q.setFromAxisAngle(Mangroves.UP, t.yaw);
      this.lq.setFromAxisAngle(this.ax.set(Math.cos(t.leanYaw), 0, Math.sin(t.leanYaw)), t.lean);
      this.q.premultiply(this.lq);
      this.m.compose(this.v.set(t.x, t.y, t.z), this.q, this.sc.set(t.s, t.s * t.h, t.s));
      this.mesh.setMatrixAt(i, this.m);
      this.mesh.setColorAt(i, this.col.setRGB(0.85 + 0.25 * t.tint, 0.9 + 0.2 * t.tint, 0.85 + 0.15 * (1 - t.tint)));
    });
    this.mesh.count = near.length;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.info.drawn = near.length;
  }
}
