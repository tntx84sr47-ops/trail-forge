import * as THREE from 'three';

/**
 * T-36 A2 — sector (cell) culling for the static instanced vegetation (trees, grass, undergrowth, reeds).
 * Those meshes used frustumCulled=false, so the whole ring around the camp was drawn even behind the camera
 * (PERF-PASS-GROK: ~355k of 556k tris at the camp). Instances are bucketed into square cells; every frame only the
 * cells inside the camera frustum (and the group's draw distance) are packed to the front of the instance buffer.
 * Draw calls do not grow: one InstancedMesh stays one call, only its count and contents change.
 *
 * Works with meshes rewritten by others (ForestLOD near/far): a new instanceMatrix version means "capture again".
 */

export interface CullOpts {
  /** Cell edge in metres. */
  cell: number;
  /** Cells farther than this from the camera are skipped (metres, Infinity = frustum only). */
  maxDist: number;
  /** Extra radius per instance (crown size). */
  pad: number;
  /** W12: cells whose nearest edge is farther than this draw only every second instance (unset = never)... */
  thinDist?: number;
  /** ...and farther than this, every third. */
  thin3Dist?: number;
}

/** Per group name; unknown groups are not culled. */
export const CULL_BY_GROUP: Record<string, CullOpts> = {
  trees: { cell: 40, maxDist: Infinity, pad: 14 }, // pad also covers shadows cast into view from just outside it
  grass: { cell: 24, maxDist: 115, pad: 1 },
  undergrowth: { cell: 32, maxDist: 170, pad: 2 },
  reeds: { cell: 24, maxDist: 190, pad: 2 },
};

/**
 * T33c follow-up: a live cap on the tree draw distance, null = none. v2 Low (and battery saver) has no tree impostors
 * (render/quality.ts treeNear = Infinity) while the v2 region forest spans 2.2 km, so every tree in the frustum was a full
 * mesh to the horizon (W11: 358k tris p50 on Low). region-forest.ts sets this for v2 worlds.
 */
export const treeCull: { maxDist: (() => number) | null; thinDist: (() => number) | null } = { maxDist: null, thinDist: null };
const treeOpts: CullOpts = { ...CULL_BY_GROUP.trees! };
/** The every-third band starts at this many times treeCull.thinDist. */
const THIN3_MUL = 2.5;
if (typeof window !== 'undefined') (window as unknown as { __tfTreeCull: typeof treeCull }).__tfTreeCull = treeCull; // debug / e2e

/**
 * "Must repack" key. Never equal to a visible-cell key: an empty visible set joins to '', and a fresh capture with the
 * key '' left a mesh nobody could see at its full rewritten count (all trees drawn: W11 v2 Low peaks of ~0.9 M tris).
 */
const STALE = '#';

interface Cell {
  start: number;
  n: number;
  sphere: THREE.Sphere;
}

interface State {
  version: number;
  colorVersion: number;
  src: Float32Array;
  srcColor: Float32Array | null;
  cells: Cell[];
  key: string;
  total: number;
  density: number;
  /** count this culler last wrote; a different count means someone else set it (setGrassDensity) */
  written: number;
  /** LEAD: instances of the cells near the camera, packed first; the shadow pass draws only these */
  nearW: number;
}

const states = new WeakMap<THREE.InstancedMesh, State>();
const frustum = new THREE.Frustum();
const projView = new THREE.Matrix4();
const tmp = new THREE.Vector3();

/**
 * Per-frame counters (reset each frame) plus two debug fields that persist: `off` draws every cell (the reference
 * for the no-popping check, tests/e2e/world2-w1-border.spec.ts) and `changes` counts visible-set repacks.
 */
export const cullStats = { meshes: 0, visibleCells: 0, cells: 0, instances: 0, drawn: 0, rebuilds: 0, off: false, changes: 0 };

// ==== LEAD begin ==== owner bench 2026-12-07 (High 752k tris): the shadow pass redrew every visible tree to the horizon,
// but the shadow map is a 56 m box around the camera (render/sky.ts). Cells are packed nearest-first and the shadow pass
// draws only the near block (onBeforeShadow); the camera pass still draws every visible cell. Quality settings unchanged.
/** Cells whose nearest edge is within this many metres of the camera are drawn into the shadow map (box half-diagonal ~40 + margin). */
export const SHADOW_NEAR_M = 64;
function installShadowLimit(mesh: THREE.InstancedMesh, st: State): void {
  if (mesh.userData.shNear) return;
  mesh.userData.shNear = true;
  let saved = -1;
  mesh.onBeforeShadow = () => {
    if (cullStats.off || st.nearW >= mesh.count) return;
    saved = mesh.count;
    mesh.count = st.nearW;
  };
  mesh.onAfterShadow = () => {
    if (saved >= 0) mesh.count = saved;
    saved = -1;
  };
}
// ==== LEAD end ====

function capture(mesh: THREE.InstancedMesh, o: CullOpts, density: number): State {
  // grass keeps its full set in the buffer and only lowers count for density (userData.total = full size)
  const n = Math.min(mesh.instanceMatrix.count, (mesh.userData.total as number | undefined) ?? mesh.count);
  const arr = mesh.instanceMatrix.array as Float32Array;
  const colors = mesh.instanceColor ? (mesh.instanceColor.array as Float32Array) : null;
  const buckets = new Map<string, number[]>();
  for (let i = 0; i < n; i++) {
    const x = arr[i * 16 + 12]!;
    const z = arr[i * 16 + 14]!;
    const k = `${Math.floor(x / o.cell)},${Math.floor(z / o.cell)}`;
    let b = buckets.get(k);
    if (!b) buckets.set(k, (b = []));
    b.push(i);
  }
  const src = new Float32Array(n * 16);
  const srcColor = colors ? new Float32Array(n * 3) : null;
  const cells: Cell[] = [];
  let w = 0;
  for (const idx of buckets.values()) {
    const start = w;
    let minY = Infinity;
    let maxY = -Infinity;
    let cx = 0;
    let cz = 0;
    for (const i of idx) {
      src.set(arr.subarray(i * 16, i * 16 + 16), w * 16);
      if (srcColor && colors) srcColor.set(colors.subarray(i * 3, i * 3 + 3), w * 3);
      const y = arr[i * 16 + 13]!;
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
      cx += arr[i * 16 + 12]!;
      cz += arr[i * 16 + 14]!;
      w++;
    }
    cx /= idx.length;
    cz /= idx.length;
    let r = 0;
    for (let j = start; j < w; j++) r = Math.max(r, Math.hypot(src[j * 16 + 12]! - cx, src[j * 16 + 14]! - cz));
    const sphere = new THREE.Sphere(new THREE.Vector3(cx, (minY + maxY) / 2, cz), Math.hypot(r, (maxY - minY) / 2) + o.pad);
    cells.push({ start, n: idx.length, sphere });
  }
  return { version: -1, colorVersion: -1, src, srcColor, cells, key: STALE, total: n, density, written: -1, nearW: n };
}

function cullMesh(mesh: THREE.InstancedMesh, o: CullOpts, cam: THREE.Vector3): void {
  const density = (mesh.userData.density as number | undefined) ?? 1;
  let st = states.get(mesh);
  if (!st || st.version !== mesh.instanceMatrix.version) {
    // First sight, or someone (ForestLOD, a rebuild) rewrote the buffer: capture its current contents.
    st = capture(mesh, o, density);
    states.set(mesh, st);
    cullStats.rebuilds++;
  }
  if (st.density !== density || mesh.count !== st.written) {
    st.density = density;
    st.key = STALE;
  }
  installShadowLimit(mesh, st); // LEAD
  const visNear: number[] = []; // LEAD: cells inside the shadow box come first
  const visFar: number[] = [];
  for (let c = 0; c < st.cells.length; c++) {
    const s = st.cells[c]!.sphere;
    if (cullStats.off) {
      visFar.push(c);
      continue;
    }
    const edge = tmp.copy(s.center).sub(cam).setY(0).length() - s.radius;
    if (edge > o.maxDist) continue;
    // stored as c * 4 + stride (1 = every instance, 2 / 3 = thinned), so the key changes when a cell crosses a band
    if (frustum.intersectsSphere(s)) (edge <= SHADOW_NEAR_M ? visNear : visFar).push(c * 4 + (o.thin3Dist !== undefined && edge > o.thin3Dist ? 3 : o.thinDist !== undefined && edge > o.thinDist ? 2 : 1));
  }
  const vis = visNear.concat(visFar); // LEAD
  cullStats.cells += st.cells.length;
  cullStats.visibleCells += vis.length;
  cullStats.instances += st.total;
  const key = vis.join(',');
  if (key !== st.key) {
    const arr = mesh.instanceMatrix.array as Float32Array;
    const colors = mesh.instanceColor ? (mesh.instanceColor.array as Float32Array) : null;
    let w = 0;
    let nearW = 0; // LEAD
    let vi = 0; // LEAD
    for (const v of vis) {
      if (vi++ === visNear.length) nearW = w; // LEAD: the near block ends here
      const cell = st.cells[v >> 2]!;
      const stride = v & 3;
      const take = density >= 1 ? cell.n : Math.ceil(cell.n * density);
      if (stride > 1) {
        // far and thinned: every second / third instance, so a grove keeps its outline (not its first half)
        for (let i = 0; i < take; i += stride) {
          const j = cell.start + i;
          arr.set(st.src.subarray(j * 16, j * 16 + 16), w * 16);
          if (colors && st.srcColor) colors.set(st.srcColor.subarray(j * 3, j * 3 + 3), w * 3);
          w++;
        }
        continue;
      }
      arr.set(st.src.subarray(cell.start * 16, (cell.start + take) * 16), w * 16);
      if (colors && st.srcColor) colors.set(st.srcColor.subarray(cell.start * 3, (cell.start + take) * 3), w * 3);
      w += take;
    }
    if (visNear.length >= vis.length) nearW = w; // LEAD: no far cells
    st.nearW = nearW; // LEAD
    mesh.count = w;
    mesh.instanceMatrix.clearUpdateRanges();
    mesh.instanceMatrix.addUpdateRange(0, Math.max(1, w) * 16);
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) {
      mesh.instanceColor.clearUpdateRanges();
      mesh.instanceColor.addUpdateRange(0, Math.max(1, w) * 3);
      mesh.instanceColor.needsUpdate = true;
    }
    st.key = key;
    st.written = w;
    cullStats.changes++;
    st.version = mesh.instanceMatrix.version;
  }
  cullStats.drawn += mesh.count;
}

/** Call once per frame before rendering. `roots` = the vegetation groups / meshes (grass, trees, undergrowth, reeds). */
export function cullVegetation(camera: THREE.Camera, roots: readonly THREE.Object3D[]): void {
  camera.updateMatrixWorld();
  projView.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  frustum.setFromProjectionMatrix(projView);
  cullStats.meshes = cullStats.cells = cullStats.visibleCells = cullStats.instances = cullStats.drawn = 0;
  const cam = camera.getWorldPosition(new THREE.Vector3());
  for (const root of roots) {
    let o = CULL_BY_GROUP[root.name];
    if (!o) continue;
    if (root.name === 'trees' && (treeCull.maxDist || treeCull.thinDist)) {
      treeOpts.maxDist = treeCull.maxDist?.() ?? CULL_BY_GROUP.trees!.maxDist;
      const thin = treeCull.thinDist?.() ?? Infinity;
      treeOpts.thinDist = thin < Infinity ? thin : undefined;
      treeOpts.thin3Dist = thin < Infinity ? thin * THIN3_MUL : undefined;
      o = treeOpts;
    }
    root.traverse((obj) => {
      const m = obj as THREE.InstancedMesh;
      if (!m.isInstancedMesh || m.name === 'tree-colliders' || m.name === 'tree-impostors' || !m.visible) return;
      cullStats.meshes++;
      cullMesh(m, o, cam);
    });
  }
}
