/**
 * GFX-21 (ITEMS/GFX): draws work-trace-model.ts. Three InstancedMeshes (wood chips, stone / scrap flakes, cut stems),
 * one draw each, per-instance colour, lit like the ground (MeshStandardMaterial), casting no shadow. Re-laid out only
 * when a worked node near the player changes (checked every 0.25 s, by time: a slow phone frame does not delay it).
 * Off with ?worktrace=0. QA readout: window.__tfWorkTrace.
 */
import * as THREE from 'three';
import { NodeCut } from './node-cut.ts';
import { TRACE_BUDGET, traceKey, traceLayout, type TraceNode, type TraceShape } from './work-trace-model.ts';

export function workTraceOn(search = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('worktrace') !== '0';
}

const GEO: Record<TraceShape, () => THREE.BufferGeometry> = {
  chip: () => new THREE.BoxGeometry(0.15, 0.026, 0.075),
  flake: () => new THREE.IcosahedronGeometry(0.08, 0).scale(1, 0.45, 0.8),
  stem: () => new THREE.CylinderGeometry(0.01, 0.014, 0.32, 4).rotateZ(Math.PI / 2),
};
const LIFT: Record<TraceShape, number> = { chip: 0.016, flake: 0.024, stem: 0.013 };

type Stats = { nodes: number; pieces: Record<TraceShape, number>; relayouts: number };

export class WorkTrace {
  private readonly meshes = new Map<TraceShape, THREE.InstancedMesh>();
  private key = '';
  private last = -Infinity;
  readonly stats: Stats = { nodes: 0, pieces: { chip: 0, flake: 0, stem: 0 }, relayouts: 0 };
  private readonly on = workTraceOn();
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Euler();
  private readonly v = new THREE.Vector3();
  private readonly sc = new THREE.Vector3();
  private readonly c = new THREE.Color();

  /** GFX-65: the cut on the worked node itself (notch in the trunk, fresh rock facets); own ?nodecut=0 switch. */
  readonly cut: NodeCut;

  constructor(scene: THREE.Scene) {
    this.cut = new NodeCut(scene);
    if (!this.on) return;
    for (const shape of ['chip', 'flake', 'stem'] as TraceShape[]) {
      const mat = new THREE.MeshStandardMaterial({ roughness: shape === 'flake' ? 0.85 : 0.95, metalness: 0 });
      const mesh = new THREE.InstancedMesh(GEO[shape](), mat, TRACE_BUDGET);
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(TRACE_BUDGET * 3), 3);
      mesh.count = 0;
      mesh.frustumCulled = false; // spans many nodes; count is 0 when nothing is worked
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      mesh.name = `work-trace:${shape}`;
      mesh.raycast = () => {};
      scene.add(mesh);
      this.meshes.set(shape, mesh);
    }
    (globalThis as { __tfWorkTrace?: WorkTrace }).__tfWorkTrace = this;
  }

  /** Per frame; does real work at most every 0.25 s and only when the worked nodes near the player change. */
  sync(nodes: readonly TraceNode[] | undefined, player: { x: number; z: number }, heightAt: (x: number, z: number) => number, now = performance.now()): void {
    this.cut.frame(); // GFX-65: follows the worked node's highlight bob
    if (now - this.last < 250) return;
    this.last = now;
    this.cut.sync(nodes, player);
    if (!this.on) return;
    const layout = traceLayout(nodes ?? [], player.x, player.z);
    const key = traceKey(layout);
    if (key === this.key) return;
    this.key = key;
    this.stats.relayouts++;
    const n: Record<TraceShape, number> = { chip: 0, flake: 0, stem: 0 };
    for (const { node, pieces } of layout)
      for (const p of pieces) {
        const mesh = this.meshes.get(p.shape)!;
        const i = n[p.shape]++;
        const x = node.x + p.x, z = node.z + p.z;
        this.v.set(x, heightAt(x, z) + LIFT[p.shape] * p.s, z);
        this.q.setFromEuler(this.e.set(p.tilt, p.ry, p.tilt * 0.6));
        this.sc.setScalar(p.s);
        mesh.setMatrixAt(i, this.m.compose(this.v, this.q, this.sc));
        mesh.setColorAt(i, this.c.setHex(p.color));
      }
    for (const [shape, mesh] of this.meshes) {
      mesh.count = n[shape];
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    this.stats.nodes = layout.length;
    this.stats.pieces = n;
  }
}
