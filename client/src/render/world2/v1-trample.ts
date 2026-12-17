/**
 * W147 V1-TRAMPLE: tall plants bend where the family walks through them and slowly stand back up. One trample memory
 * for the whole scene is fed with the hero, Adam and Jacqueline (on the ground, not carried); each instanced plant
 * layer that wants it (W146 verge clumps, W116 brook-valley tussocks and flowers) owns a `trampleLayer`, which keeps
 * each instance's resting pose, indexes the instances on a grid and, at most every `tickS`, re-writes only the
 * instances near a live footfall (and those just let go). No draw calls, no shader change. `?trample=0` turns it off.
 */
import * as THREE from 'three';
import type { Game } from '@shared/index.ts';
import { mapCompanions } from '@shared/world/map-companions.ts';
import { V1_TRAMPLE, TRAMPLE_WALKERS, TrampleMemory, PlantGrid, bendAt, splatTrample } from './v1-trample-core';

export function trampleOn(): boolean {
  return !(typeof location !== 'undefined' && /[?&]trample=0/.test(location.search));
}

/** An instance's resting pose. */
export interface TrampleBase { x: number; y: number; z: number; yaw: number; sx: number; sy: number; sz: number }

const memory = new TrampleMemory();
const clock = (): number => performance.now() / 1000;
let fedAt = -1;
let fedGame: Game | null = null;

const qa = {
  layers: [] as { name: string; count: number; bent: number; at: { x: number; z: number } | null }[],
  /** footfalls kept now */
  get pts() { return memory.pts.length; },
  writes: 0,
  ticks: 0,
  ms: 0,
  /** e2e: lay a walked track from (x0, z0) to (x1, z1), ageS seconds old (footfalls every stepM). */
  walkLine(x0: number, z0: number, x1: number, z1: number, ageS = 0): number {
    const d = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(d / V1_TRAMPLE.stepM));
    const hx = (x1 - x0) / (d || 1), hz = (z1 - z0) / (d || 1), t = clock() - ageS;
    for (let i = 0; i <= n; i++) memory.add({ x: x0 + ((x1 - x0) * i) / n, z: z0 + ((z1 - z0) * i) / n, t, hx, hz });
    return n + 1;
  },
  clear(): void { memory.clear(); },
};
(globalThis as unknown as { __tfTrample?: unknown }).__tfTrample = qa;

/** Feed the walkers' positions (once per ~frame for all layers). */
function feed(game: Game, now: number): void {
  if (fedGame !== game) { memory.clear(); fedGame = game; }
  if (now - fedAt < 0.04) return;
  fedAt = now;
  const st = game.state;
  const p = st.player.position;
  memory.walk('hero', p.x, p.z, now);
  for (const c of mapCompanions(st as unknown as Parameters<typeof mapCompanions>[0])) memory.walk(c.id, c.x, c.z, now, TRAMPLE_WALKERS[c.id] ?? 1);
  // W148: horses (ridden, led or wild) and the large animals, near the hero (where the trampled plants are drawn)
  const near = (x: number, z: number): boolean => Math.abs(x - p.x) < WALK_NEAR_M && Math.abs(z - p.z) < WALK_NEAR_M;
  for (const h of st.horses ?? []) if (near(h.x, h.z)) memory.walk('h:' + h.id, h.x, h.z, now, TRAMPLE_WALKERS.horse);
  for (const a of st.animals ?? []) {
    const w = TRAMPLE_WALKERS[a.kind];
    if (w && !a.dead && near(a.x, a.z)) memory.walk('a:' + a.id, a.x, a.z, now, w);
  }
  memory.prune(now);
}

/** W148: walkers farther than this from the hero (along x or z) are not followed. */
const WALK_NEAR_M = 60;

/** W148: the meadow-grass trample texture (RGBA: bend, lean x, lean z) round the hero, and its rect (x0, z0, 1/size, 1/size). */
const F = V1_TRAMPLE.field;
const fieldBytes = new Uint8Array(F.n * F.n * 4);
const fieldTex = new THREE.DataTexture(fieldBytes, F.n, F.n, THREE.RGBAFormat, THREE.UnsignedByteType);
fieldTex.magFilter = THREE.LinearFilter;
fieldTex.minFilter = THREE.LinearFilter;
fieldTex.wrapS = fieldTex.wrapT = THREE.ClampToEdgeWrapping;
fieldTex.needsUpdate = true;
const fieldRect = new THREE.Vector4(-1e6, -1e6, 1 / (F.n * F.cellM), 1 / (F.n * F.cellM));
let fieldAt = -1, fieldHot = false;
const fieldQa = { cells: 0, ticks: 0, ms: 0 };
(qa as unknown as { field: typeof fieldQa }).field = fieldQa;

/** The trample texture uniforms for a material (shared objects, updated in place). */
export function trampleField(): { tex: THREE.DataTexture; rect: THREE.Vector4 } {
  return { tex: fieldTex, rect: fieldRect };
}

/** Re-paint the trample texture (at most every tickS; re-centred on the hero). Call every frame from the grass mesh. */
function fieldTick(game: Game): void {
  const now = clock();
  feed(game, now);
  if (fieldAt >= 0 && now - fieldAt < V1_TRAMPLE.tickS) return;
  fieldAt = now;
  if (!memory.pts.length && !fieldHot) return; // nothing bent and nothing to clear
  const t0 = performance.now();
  const p = game.state.player.position, size = F.n * F.cellM;
  const cx = fieldRect.x + size / 2, cz = fieldRect.y + size / 2;
  if (Math.abs(p.x - cx) > F.recentreM || Math.abs(p.z - cz) > F.recentreM) {
    fieldRect.x = Math.round((p.x - size / 2) / F.cellM) * F.cellM;
    fieldRect.y = Math.round((p.z - size / 2) / F.cellM) * F.cellM;
  }
  const set = splatTrample(memory.pts, now, fieldRect.x, fieldRect.y, F.n, F.cellM, fieldBytes);
  fieldHot = set > 0;
  fieldTex.needsUpdate = true;
  fieldQa.cells = set;
  fieldQa.ticks++;
  fieldQa.ms = +(performance.now() - t0).toFixed(2);
}

/** W148: hook the meadow grass mesh: its blades lie flattened along fresh tracks (the shader side is trodden.ts). */
export function trampleMeadow(mesh: THREE.Object3D, game: Game): void {
  if (!trampleOn()) return;
  const prev = mesh.onBeforeRender;
  mesh.onBeforeRender = function (...args) {
    prev.apply(this, args);
    fieldTick(game);
  };
}

/** W148: the GLSL for a blade: `tfTrample(org)` gives (bend, lean x, lean z) at a world xz. */
export const TRAMPLE_GLSL = `
      uniform sampler2D uTpTex;
      uniform vec4 uTpRect;
      vec3 tfTrample(vec2 p) {
        vec2 uv = (p - uTpRect.xy) * uTpRect.zw;
        if (uv.x <= 0.0 || uv.y <= 0.0 || uv.x >= 1.0 || uv.y >= 1.0) return vec3(0.0);
        vec4 t = texture2D(uTpTex, uv);
        return vec3(t.r, t.g * 2.0 - 1.0, t.b * 2.0 - 1.0);
      }`;

/** W148: GLSL (inside the trodden vertex block; tdOrg = instance root xz): flatten and lean the blade. */
export const TRAMPLE_BEND_GLSL = `
        {
          vec3 tp = tfTrample(tdOrg);
          if (tp.x > 0.004) {
            #ifdef USE_INSTANCING
            vec3 ld = transpose(mat3(modelMatrix * instanceMatrix)) * vec3(tp.y, 0.0, tp.z); // the world lean in the blade's own frame
            #else
            vec3 ld = transpose(mat3(modelMatrix)) * vec3(tp.y, 0.0, tp.z);
            #endif
            vec2 l = normalize(ld.xz + vec2(1e-5));
            float h = transformed.y;
            transformed.xz += l * h * ${V1_TRAMPLE.meadowLean.toFixed(2)} * tp.x;
            transformed.y *= 1.0 - ${(1 - V1_TRAMPLE.flatY).toFixed(2)} * tp.x;
          }
        }`;

const tilt = new THREE.Quaternion(), yawQ = new THREE.Quaternion(), axis = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
const pos = new THREE.Vector3(), scl = new THREE.Vector3(), quat = new THREE.Quaternion(), mtx = new THREE.Matrix4();

function writePose(mesh: THREE.InstancedMesh, i: number, b: TrampleBase, k: number, dx: number, dz: number): void {
  yawQ.setFromAxisAngle(up, b.yaw);
  if (k > 0) {
    axis.set(dz, 0, -dx).normalize(); // rotating up about this tips the plant toward (dx, dz)
    tilt.setFromAxisAngle(axis, V1_TRAMPLE.lean * k);
    quat.multiplyQuaternions(tilt, yawQ);
  } else quat.copy(yawQ);
  pos.set(b.x, b.y, b.z);
  scl.set(b.sx, b.sy * (1 - (1 - V1_TRAMPLE.flatY) * k), b.sz);
  mesh.setMatrixAt(i, mtx.compose(pos, quat, scl));
}

export interface TrampleLayer {
  /** New resting poses (instances 0..n-1); writes them all and re-indexes. */
  relay(bases: readonly TrampleBase[]): void;
  /** Call every frame (onBeforeRender): feeds the walkers and re-writes the bent instances. */
  tick(): void;
}

export function trampleLayer(mesh: THREE.InstancedMesh, game: Game): TrampleLayer {
  let bases: readonly TrampleBase[] = [];
  let grid: PlantGrid | null = null;
  const bent = new Map<number, number>();
  const near = new Set<number>();
  let tickAt = -1;
  const row = { name: mesh.name, count: 0, bent: 0, at: null as { x: number; z: number } | null };
  qa.layers = qa.layers.filter((l) => l.name !== mesh.name);
  qa.layers.push(row);
  const on = trampleOn();
  return {
    relay(b) {
      bases = b;
      const xs = new Float32Array(b.length), zs = new Float32Array(b.length);
      b.forEach((p, i) => { xs[i] = p.x; zs[i] = p.z; writePose(mesh, i, p, 0, 0, 0); });
      grid = new PlantGrid(xs, zs, b.length);
      bent.clear();
      tickAt = -1;
      row.count = b.length;
      row.bent = 0;
      mesh.instanceMatrix.needsUpdate = true;
    },
    tick() {
      if (!on || !grid) return;
      const now = clock();
      feed(game, now);
      if (tickAt >= 0 && now - tickAt < V1_TRAMPLE.tickS) return;
      tickAt = now;
      const t0 = performance.now();
      near.clear();
      grid.near(memory.pts, near);
      let wrote = 0;
      for (const i of near) {
        const b = bases[i];
        const bend = bendAt(memory.pts, b.x, b.z, now);
        const was = bent.get(i) ?? 0;
        if (bend.k < 0.01) {
          if (was) { writePose(mesh, i, b, 0, 0, 0); bent.delete(i); wrote++; }
          continue;
        }
        if (Math.abs(bend.k - was) < 0.01) continue;
        writePose(mesh, i, b, bend.k, bend.dx, bend.dz);
        bent.set(i, bend.k);
        wrote++;
      }
      for (const i of bent.keys()) {
        if (near.has(i)) continue;
        writePose(mesh, i, bases[i], 0, 0, 0);
        bent.delete(i);
        wrote++;
      }
      if (wrote) mesh.instanceMatrix.needsUpdate = true;
      row.bent = bent.size;
      if (bent.size) { // QA: the middle of the bent plants
        let x = 0, z = 0;
        for (const i of bent.keys()) { x += bases[i].x; z += bases[i].z; }
        row.at = { x: x / bent.size, z: z / bent.size };
      } else row.at = null;
      qa.writes += wrote;
      qa.ticks++;
      qa.ms = +(performance.now() - t0).toFixed(2);
    },
  };
}
