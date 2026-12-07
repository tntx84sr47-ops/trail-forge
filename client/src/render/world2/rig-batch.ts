/**
 * WORLD W10 — rig batching: one draw call per rig instead of one per body part.
 *
 * Our characters, villagers and horses are rigs of many small meshes (a horse ~36, a villager ~12, a hero ~20), each
 * animated by moving its own Object3D. Every part is a draw call, and at the camp three heroes, two horses and three
 * villagers alone cost ~150 calls — the whole phone budget (data/perf-budget.json, lite ≤ 150).
 *
 * batchRig(root) bakes every plain opaque part (MeshStandardMaterial, no transparency / emissive / extra maps) into
 * ONE THREE.SkinnedMesh per material class (roughness / metalness / side / colour map), where the bones ARE the
 * original part meshes: bone i = part i's matrixWorld, rigid weight 1. Nothing that drives the rig has to change:
 *  - animation code keeps moving the original Object3Ds (they stay in the graph, only moved to a hidden layer);
 *  - a part hidden (visible = false on it or an ancestor), or detached, is collapsed by a zero bone matrix;
 *  - a part whose material colour changes (coat paint, mood tint) has its vertex colours rewritten (only then);
 *  - a part whose material is swapped to an unbatchable one, or whose geometry is replaced, falls back for good:
 *    it is put back on layer 0 and draws itself as before.
 * Meshes added later are not batched (they draw as before); `RigBatch.stale()` says when a rebake would pay.
 * Pure client code, nothing saved, no game state touched.
 */
import * as THREE from 'three';

/** Layer the original parts move to: no camera (main or shadow) renders it, raycasters (layer 0) skip it. */
export const RIG_HIDDEN_LAYER = 30;

export const rigBatchStats = { rigs: 0, parts: 0, batches: 0, fallbacks: 0, recolours: 0 };
if (typeof window !== 'undefined') (window as unknown as { __tfRigBatch?: unknown }).__tfRigBatch = rigBatchStats;

interface Part {
  mesh: THREE.Mesh;
  geo: THREE.BufferGeometry;
  mat: THREE.MeshStandardMaterial;
  batch: number;
  /** first vertex and vertex count in the batch geometry */
  start: number;
  count: number;
  /** the part's own vertex colours (vertexColors materials), multiplied by the material colour */
  base: Float32Array | null;
  r: number;
  g: number;
  b: number;
  mask: number;
  dead: boolean;
}

/** A per-object hook (own property), not the shared prototype one (atmosphere.ts patches Material.prototype's). */
const own = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);
const ZERO = new THREE.Matrix4().set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);

/** A material the batch can stand in for: plain opaque standard material, optionally with a colour map. */
export function batchableMaterial(m: THREE.Material | THREE.Material[]): m is THREE.MeshStandardMaterial {
  if (Array.isArray(m)) return false;
  const s = m as THREE.MeshStandardMaterial;
  if (!s.isMeshStandardMaterial || (s as THREE.MeshPhysicalMaterial).isMeshPhysicalMaterial) return false;
  if (s.transparent || s.opacity < 1 || s.alphaTest > 0 || !s.visible || s.wireframe) return false;
  if (own(s, 'onBeforeCompile') || own(s, 'customProgramCacheKey')) return false;
  if (s.emissive && (s.emissive.r > 0 || s.emissive.g > 0 || s.emissive.b > 0) && s.emissiveIntensity > 0) return false;
  if (s.normalMap || s.roughnessMap || s.metalnessMap || s.alphaMap || s.emissiveMap || s.aoMap || s.lightMap || s.bumpMap || s.displacementMap || s.envMap) return false;
  return true;
}

function eligible(o: THREE.Object3D): o is THREE.Mesh {
  const m = o as THREE.Mesh;
  if (!m.isMesh || (m as THREE.SkinnedMesh).isSkinnedMesh || (m as THREE.InstancedMesh).isInstancedMesh) return false;
  if (m.userData.noRigBatch || own(m, 'onBeforeRender')) return false;
  if (!m.layers.isEnabled(0)) return false;
  const g = m.geometry;
  if (!g?.attributes.position || !g.attributes.normal || g.morphAttributes.position) return false; // groups are ignored with one material
  if (g.attributes.position.itemSize !== 3 || (g.attributes.position as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute) return false;
  if (g.drawRange.start !== 0 || g.drawRange.count !== Infinity) return false;
  return batchableMaterial(m.material);
}

/** Batch class of a material: parts of one class share one skinned mesh. */
export function batchKey(m: THREE.MeshStandardMaterial): string {
  const q = (v: number) => Math.round(v * 5) / 5;
  return `${m.map ? m.map.uuid : '-'}|${q(m.roughness)}|${q(m.metalness)}|${m.side}|${m.flatShading ? 1 : 0}|${m.fog ? 1 : 0}`;
}

const sharedMats = new Map<string, THREE.MeshStandardMaterial>();
function materialFor(key: string, like: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  let m = sharedMats.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: like.map,
      roughness: Math.round(like.roughness * 5) / 5,
      metalness: Math.round(like.metalness * 5) / 5,
      side: like.side,
      flatShading: like.flatShading,
      fog: like.fog,
    });
    m.name = 'rig-batch';
    sharedMats.set(key, m);
  }
  return m;
}

/** Hides a part from every camera and raycaster without touching `visible` (code reads that). */
function hide(p: Part): void {
  p.mask = p.mesh.layers.mask;
  p.mesh.layers.set(RIG_HIDDEN_LAYER);
}

class PartSkeleton extends THREE.Skeleton {
  private readonly rig: RigBatch;
  private readonly batch: number;
  constructor(bones: THREE.Object3D[], rig: RigBatch, batch: number) {
    super(bones as THREE.Bone[], bones.map(() => new THREE.Matrix4()));
    this.rig = rig;
    this.batch = batch;
  }
  override update(): void {
    if (this.boneMatrices) this.rig.sync(this.batch, this.boneMatrices);
    if (this.boneTexture !== null) this.boneTexture.needsUpdate = true;
  }
}

export class RigBatch {
  readonly meshes: THREE.SkinnedMesh[] = [];
  readonly parts: Part[] = [];
  private byBatch: Part[][] = [];
  private onRemoved = () => this.release();
  readonly root: THREE.Object3D;

  constructor(root: THREE.Object3D) {
    this.root = root;
  }

  /** Bake. Returns false (and changes nothing) when fewer than 3 parts would batch. */
  bake(): boolean {
    const root = this.root;
    root.updateMatrixWorld(true);
    const groups = new Map<string, THREE.Mesh[]>();
    root.traverse((o) => {
      if (o === root || !eligible(o)) return;
      const k = batchKey(o.material as THREE.MeshStandardMaterial);
      const list = groups.get(k) ?? [];
      list.push(o);
      groups.set(k, list);
    });
    let total = 0;
    for (const l of groups.values()) total += l.length;
    if (total < 3) return false;
    const rootInv = new THREE.Matrix4().copy(root.matrixWorld).invert();
    const v = new THREE.Vector3();
    for (const [key, list] of groups) {
      if (list.length < 2 && groups.size > 1) continue; // a lone part of its class gains nothing
      const batch = this.meshes.length;
      const withUv = key[0] !== '-';
      let verts = 0;
      let idx = 0;
      for (const m of list) {
        verts += m.geometry.attributes.position!.count;
        idx += m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position!.count;
      }
      const pos = new Float32Array(verts * 3);
      const nor = new Float32Array(verts * 3);
      const col = new Float32Array(verts * 3);
      const uv = withUv ? new Float32Array(verts * 2) : null;
      const si = new Uint16Array(verts * 4);
      const sw = new Float32Array(verts * 4);
      const index = verts > 65535 ? new Uint32Array(idx) : new Uint16Array(idx);
      const box = new THREE.Box3();
      const parts: Part[] = [];
      let at = 0;
      let ia = 0;
      list.forEach((m, bone) => {
        const g = m.geometry;
        const n = g.attributes.position!.count;
        const mat = m.material as THREE.MeshStandardMaterial;
        const p = g.attributes.position!;
        const nn = g.attributes.normal!;
        const toRoot = new THREE.Matrix4().multiplyMatrices(rootInv, m.matrixWorld);
        for (let i = 0; i < n; i++) {
          pos[(at + i) * 3] = p.getX(i);
          pos[(at + i) * 3 + 1] = p.getY(i);
          pos[(at + i) * 3 + 2] = p.getZ(i);
          nor[(at + i) * 3] = nn.getX(i);
          nor[(at + i) * 3 + 1] = nn.getY(i);
          nor[(at + i) * 3 + 2] = nn.getZ(i);
          si[(at + i) * 4] = bone;
          sw[(at + i) * 4] = 1;
          box.expandByPoint(v.set(p.getX(i), p.getY(i), p.getZ(i)).applyMatrix4(toRoot));
        }
        if (uv) {
          const u = g.attributes.uv;
          for (let i = 0; i < n; i++) {
            uv[(at + i) * 2] = u ? u.getX(i) : 0;
            uv[(at + i) * 2 + 1] = u ? u.getY(i) : 0;
          }
        }
        if (g.index) for (let i = 0; i < g.index.count; i++) index[ia++] = g.index.getX(i) + at;
        else for (let i = 0; i < n; i++) index[ia++] = at + i;
        let base: Float32Array | null = null;
        const c = g.attributes.color;
        if (mat.vertexColors && c) {
          base = new Float32Array(n * 3);
          for (let i = 0; i < n; i++) {
            base[i * 3] = c.getX(i);
            base[i * 3 + 1] = c.itemSize > 1 ? c.getY(i) : c.getX(i);
            base[i * 3 + 2] = c.itemSize > 2 ? c.getZ(i) : c.getX(i);
          }
        }
        const part: Part = { mesh: m, geo: g, mat, batch, start: at, count: n, base, r: -1, g: -1, b: -1, mask: m.layers.mask, dead: false };
        writeColour(col, part);
        parts.push(part);
        at += n;
      });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      if (uv) geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
      geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
      geo.setIndex(new THREE.BufferAttribute(index, 1));
      const sk = new THREE.SkinnedMesh(geo, materialFor(key, list[0]!.material as THREE.MeshStandardMaterial));
      sk.name = 'rig-batch';
      sk.userData.noRigBatch = true;
      sk.bindMode = THREE.AttachedBindMode;
      sk.bind(new PartSkeleton(list, this, batch), new THREE.Matrix4());
      // Bounds in the root's space with room for the limbs to swing (computeBoundingSphere would skin every vertex).
      const sphere = box.getBoundingSphere(new THREE.Sphere());
      sphere.radius = sphere.radius * 1.35 + 0.4;
      sk.boundingSphere = sphere;
      sk.boundingBox = box.clone().expandByScalar(sphere.radius * 0.35 + 0.4);
      sk.castShadow = list.some((m) => m.castShadow);
      sk.receiveShadow = list.some((m) => m.receiveShadow);
      sk.renderOrder = list[0]!.renderOrder;
      root.add(sk);
      this.meshes.push(sk);
      this.byBatch[batch] = parts;
      for (const p of parts) {
        hide(p);
        this.parts.push(p);
      }
      rigBatchStats.batches++;
    }
    if (!this.meshes.length) return false;
    rigBatchStats.rigs++;
    rigBatchStats.parts += this.parts.length;
    root.addEventListener('removed', this.onRemoved);
    root.userData.rigBatch = this;
    return true;
  }

  /** Per frame, from the skeleton update the renderer runs once per frame for each batch mesh. */
  sync(batch: number, out: Float32Array): void {
    const parts = this.byBatch[batch]!;
    const sk = this.meshes[batch]!;
    let recolour = false;
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i]!;
      if (!p.dead) this.check(p);
      if (p.dead || !this.shown(p.mesh)) {
        ZERO.toArray(out, i * 16);
        continue;
      }
      p.mesh.matrixWorld.toArray(out, i * 16);
      const c = p.mat.color;
      if (c.r !== p.r || c.g !== p.g || c.b !== p.b) {
        writeColour(sk.geometry.attributes.color!.array as Float32Array, p);
        recolour = true;
      }
    }
    if (recolour) {
      sk.geometry.attributes.color!.needsUpdate = true;
      rigBatchStats.recolours++;
    }
  }

  /** A part whose material or geometry changed under us: re-file it, or let it draw itself again. */
  private check(p: Part): void {
    const m = p.mesh;
    if (m.geometry !== p.geo) return this.fallback(p);
    if (m.material === p.mat && batchableMaterial(p.mat)) return;
    if (batchableMaterial(m.material) && batchKey(m.material) === batchKey(p.mat) && (m.material.vertexColors === p.mat.vertexColors)) {
      p.mat = m.material;
      p.r = -1; // repaint
      return;
    }
    this.fallback(p);
  }

  private fallback(p: Part): void {
    p.dead = true;
    p.mesh.layers.mask = p.mask;
    rigBatchStats.fallbacks++;
  }

  /** Visible up to the root, and still attached to it. */
  private shown(o: THREE.Object3D): boolean {
    for (let c: THREE.Object3D | null = o; c; c = c.parent) {
      if (!c.visible) return false;
      if (c === this.root) return true;
    }
    return false;
  }

  /** Parts that fell back or left the rig, and plain meshes added after the bake: a rebake would pay. */
  stale(): boolean {
    let lost = 0;
    for (const p of this.parts) if (p.dead || !this.shown(p.mesh)) lost++;
    let fresh = 0;
    this.root.traverseVisible((o) => {
      if (o !== this.root && eligible(o)) fresh++;
    });
    return fresh >= 3 || (lost > 0 && lost >= this.parts.length * 0.5 && fresh >= 2);
  }

  /** GPU buffers go when the rig leaves the scene; they come back by themselves if it is added again. */
  private release(): void {
    for (const sk of this.meshes) {
      sk.geometry.dispose();
      sk.skeleton.dispose();
    }
  }

  /** Undo: parts draw themselves again, the batch meshes go. */
  dispose(): void {
    for (const p of this.parts) if (!p.dead) p.mesh.layers.mask = p.mask;
    for (const sk of this.meshes) {
      sk.removeFromParent();
      sk.geometry.dispose();
      sk.skeleton.dispose();
    }
    this.root.removeEventListener('removed', this.onRemoved);
    if (this.root.userData.rigBatch === this) delete this.root.userData.rigBatch;
    this.meshes.length = 0;
    this.parts.length = 0;
    this.byBatch.length = 0;
  }
}

function writeColour(out: Float32Array, p: Part): void {
  const c = p.mat.color;
  p.r = c.r;
  p.g = c.g;
  p.b = c.b;
  for (let i = 0; i < p.count; i++) {
    const o = (p.start + i) * 3;
    if (p.base) {
      out[o] = p.base[i * 3]! * c.r;
      out[o + 1] = p.base[i * 3 + 1]! * c.g;
      out[o + 2] = p.base[i * 3 + 2]! * c.b;
    } else {
      out[o] = c.r;
      out[o + 1] = c.g;
      out[o + 2] = c.b;
    }
  }
}

/** Batch a rig once (no-op if it already is). Returns the batch, or null when it has too few plain parts. */
export function batchRig(root: THREE.Object3D): RigBatch | null {
  const had = root.userData.rigBatch as RigBatch | undefined;
  if (had) return had;
  const b = new RigBatch(root);
  return b.bake() ? b : null;
}

/**
 * Keep a long-lived rig batched (heroes: gear and hair come and go; fauna: parts can arrive after the first frame).
 * Call every frame. A rig not batched yet is tried every `retryMs`; a batched one is checked for staleness every
 * `everyMs` and rebaked when gear or parts changed. Time-based, so a slow device does not wait longer.
 */
export function keepRigBatched(root: THREE.Object3D, everyMs = 750, retryMs = 250, now = performance.now()): void {
  const had = root.userData.rigBatch as RigBatch | undefined;
  const next = (root.userData.rigBatchAt as number | undefined) ?? 0;
  if (now < next) return;
  let b = had ?? batchRig(root);
  if (had && had.stale()) {
    had.dispose();
    b = batchRig(root);
  }
  root.userData.rigBatchAt = now + (b ? everyMs : retryMs);
}
