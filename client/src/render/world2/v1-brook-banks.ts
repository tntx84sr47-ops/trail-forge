/**
 * WORLD W114 BROOK-BANKS — the wood along the v1 brook (placement: shared/world/v1-brook-banks.ts). Birches (the forest's
 * own birch art, another seed), willow-like scrub (Bush_2) and tall wet-ground plants (Plant_3) on both banks, more where
 * the water is calm, and a fallen trunk across the water here and there (bark cylinder, root plate, broken top, moss on
 * its upper side, built in world space). Same vertex-colour + shared-wind materials as the forest, instanced: ≤ 4 draw calls. Heights follow
 * the drawn ground like the brook's stones (`follow` re-lays them when the brook re-lays). Loaded in the background: the brook shows at once, its
 * banks a moment later. v1 only; ?brook=0 off with the brook, ?banks=0 off alone. QA: window.__tfBrookBanks.
 */
import * as THREE from 'three';
import type { Game } from '@shared/index.ts';
import type { Brook } from '@shared/world/v1-brook.ts';
import { brookBanks, type BankKind, type BrookBanks, type BrookLog } from '@shared/world/v1-brook-banks.ts';
import { v1Paths } from '@shared/world/v1-paths.ts';
import { createHeightContext } from '@shared/terrain.ts';
import { loadTreeTemplate } from '../glb-forest';
import { artTreeParts } from '../gfx-trees-live';
import { applyWind } from '../wind';
import { mapSeed, seededRng } from '../rocks';

export interface BankStats { trees: number; bushes: number; plants: number; logs: number; ready: boolean; ms: number; failed: string }

const FILES: Record<BankKind, string> = { tree: 'BirchTree_2.glb', bush: 'Bush_2.glb', plant: 'Plant_3.glb' };

/** The plan for a game's brooks (also what the QA hook shows). */
export function banksOf(game: Game, brooks: readonly Brook[]): BrookBanks {
  const st = game.state;
  const c = createHeightContext(st.seed, st.mapId, 1);
  const villages = (st.villages ?? []).map((v) => ({ id: v.id, x: v.center.x, z: v.center.z, r: v.radius }));
  const built = [...(st.builds ?? []), ...(st.farms ?? [])].map((b) => ({ x: b.x, z: b.z }));
  return brookBanks(brooks, st.seed, { camp: st.camp, villages, built, paths: v1Paths(c, st.seed, villages) }, game.heightAt, game.waterLevel);
}

/** Append a geometry's triangles (position + one colour per vertex) to the arrays. */
function put(g: THREE.BufferGeometry, m: THREE.Matrix4, P: number[], C: number[], col: (x: number, y: number, z: number) => [number, number, number]): void {
  const n = g.index ? g.toNonIndexed() : g;
  n.applyMatrix4(m);
  const p = n.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    P.push(p.getX(i), p.getY(i), p.getZ(i));
    C.push(...col(p.getX(i), p.getY(i), p.getZ(i)));
  }
  if (n !== g) n.dispose();
  g.dispose();
}

/**
 * The fallen trunks in world space (one mesh, ≤ maxLogs a brook): a tapering, slightly bent bark cylinder resting on both
 * banks, the torn-out root plate standing up at its foot (earth and roots, ~4 trunk radii across, leaning back), two broken branch
 * stubs near the top, moss in patches on the upper side.
 */
function logsGeometry(logs: readonly BrookLog[], drawnAt: (x: number, z: number) => number): THREE.BufferGeometry {
  const P: number[] = [], C: number[] = [];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ');
  const bark = (x: number, y: number, z: number): [number, number, number] => {
    const k = 0.85 + 0.15 * Math.sin(x * 11.3 + z * 7.7 + y * 23);
    const moss = Math.max(0, Math.sin(x * 2.1 + z * 1.7) * 0.5 + Math.sin(x * 5.3 - z * 4.1) * 0.5) ** 2;
    return [k * (0.3 - 0.1 * moss), k * (0.24 + 0.06 * moss), k * (0.18 - 0.06 * moss)];
  };
  const earth = (x: number, y: number, z: number): [number, number, number] => {
    const k = 0.8 + 0.2 * Math.sin(x * 9 + y * 13 + z * 5);
    return [0.2 * k, 0.15 * k, 0.1 * k];
  };
  for (const l of logs) {
    const ex = Math.sin(l.yaw) * l.len / 2, ez = Math.cos(l.yaw) * l.len / 2;
    const ya = drawnAt(l.x - ex, l.z - ez), yb = drawnAt(l.x + ex, l.z + ez);
    const tilt = -Math.atan2(yb - ya, l.len);
    e.set(tilt, l.yaw, 0);
    q.setFromEuler(e);
    const at = (along: number, up: number): THREE.Vector3 => new THREE.Vector3(0, up, along).applyQuaternion(q).add(new THREE.Vector3(l.x, (ya + yb) / 2 + l.r * 0.55, l.z));
    // trunk: foot (-z, thick) to top (+z), a gentle bow
    const trunk = new THREE.CylinderGeometry(l.r * 0.62, l.r, l.len, 12, 6, false);
    trunk.rotateX(Math.PI / 2);
    const tp = trunk.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < tp.count; i++) {
      const t = tp.getZ(i) / l.len; // -0.5..0.5
      tp.setY(i, tp.getY(i) + l.r * 0.5 * Math.cos(t * Math.PI) - l.r * 0.2);
      const a = Math.atan2(tp.getY(i), tp.getX(i));
      const bump = 1 + 0.06 * Math.sin(a * 5 + t * 19);
      tp.setX(i, tp.getX(i) * bump);
    }
    m.compose(at(0, 0), q, new THREE.Vector3(1, 1, 1));
    put(trunk, m, P, C, bark);
    // root plate at the foot: an uneven disc standing across the trunk, its lower edge in the bank
    const R = l.r * 4;
    const plate = new THREE.CylinderGeometry(R * 0.85, R, 0.4, 11, 1);
    plate.rotateX(Math.PI / 2);
    const pp = plate.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pp.count; i++) {
      const a = Math.atan2(pp.getY(i), pp.getX(i)), r = Math.hypot(pp.getX(i), pp.getY(i));
      const k = r > 0.01 ? 1 + 0.22 * Math.sin(a * 3 + l.x) + 0.12 * Math.sin(a * 7 + l.z) : 1;
      pp.setX(i, pp.getX(i) * k); pp.setY(i, pp.getY(i) * k);
    }
    m.compose(at(-l.len / 2 - 0.05, R * 0.4), q.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.25, 0, 0))), new THREE.Vector3(1, 1, 1));
    put(plate, m, P, C, earth);
    // two broken branch stubs near the top
    for (const [u, side] of [[0.22, 1], [0.34, -1]] as const) {
      const stub = new THREE.CylinderGeometry(l.r * 0.18, l.r * 0.28, l.r * 3.2, 6, 1);
      stub.translate(0, l.r * 1.6, 0);
      const sq = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.5, 0, side * 0.9));
      m.compose(at(l.len * u, 0), q.clone().multiply(sq), new THREE.Vector3(1, 1, 1));
      put(stub, m, P, C, bark);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/**
 * Add the bank wood to the brook group (in the background). `drawnAt` gives the drawn ground; `relaid` is bumped by the
 * brook when it re-lays its heights, so the banks follow.
 */
export function addBrookBanks(group: THREE.Group, game: Game, brooks: readonly Brook[], drawnAt: (x: number, z: number) => number, relaid: () => number): { stats: BankStats; follow: () => void } {
  const stats: BankStats = { trees: 0, bushes: 0, plants: 0, logs: 0, ready: false, ms: 0, failed: '' };
  const qa = { stats, plan: null as BrookBanks | null };
  (globalThis as unknown as { __tfBrookBanks?: unknown }).__tfBrookBanks = qa;
  if (/[?&]banks=0/.test(globalThis.location?.search ?? '')) return { stats, follow: () => {} };
  const t0 = performance.now();
  const plan = banksOf(game, brooks);
  qa.plan = plan;
  const dummy = new THREE.Object3D();
  const rnd = seededRng(mapSeed(game, 114));
  const meshes: { mesh: THREE.InstancedMesh; place: (i: number) => void; n: number }[] = [];

  // fallen trunks (built here in world space, no file; rebuilt when the brook re-lays)
  let logs: THREE.Mesh | null = null;
  const layLogs = (): void => {
    if (!plan.logs.length) return;
    if (!logs) {
      logs = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }));
      logs.name = 'brook-logs';
      logs.castShadow = true;
      logs.receiveShadow = true;
      group.add(logs);
    }
    logs.geometry.dispose();
    logs.geometry = logsGeometry(plan.logs, drawnAt);
  };
  stats.logs = plan.logs.length;

  const lay = (): void => {
    layLogs();
    for (const m of meshes) {
      for (let i = 0; i < m.n; i++) m.place(i);
      m.mesh.instanceMatrix.needsUpdate = true;
    }
  };
  let laid = relaid();
  lay();
  const follow = (): void => {
    const r = relaid();
    if (r !== laid) { laid = r; lay(); }
  };

  const treeMat = (height: number, amp: number): THREE.MeshStandardMaterial => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0, side: THREE.DoubleSide });
    applyWind(m, { height, amp });
    return m;
  };
  const mats: Record<BankKind, THREE.MeshStandardMaterial> = { tree: treeMat(7, 0.55), bush: treeMat(1.6, 0.22), plant: treeMat(1.2, 0.26) };
  const names: Record<BankKind, string> = { tree: 'brook-bank-trees', bush: 'brook-bank-bushes', plant: 'brook-bank-plants' };
  void Promise.all((Object.keys(FILES) as BankKind[]).map(async (kind) => {
    const list = plan.plants.filter((p) => p.kind === kind);
    if (!list.length) return;
    const url = `./assets/nature/${FILES[kind]}`;
    let part: { geo: THREE.BufferGeometry; mat: THREE.Material };
    try {
      const glb = await loadTreeTemplate(FILES[kind]);
      part = kind === 'tree' ? artTreeParts(url, [glb])[0]! : glb;
    } catch (e) {
      stats.failed += `${FILES[kind]} `;
      console.warn('brook banks skip', FILES[kind], e);
      return;
    }
    const mesh = new THREE.InstancedMesh(part.geo, mats[kind], list.length);
    mesh.name = names[kind];
    mesh.castShadow = kind !== 'plant';
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    const tint = new THREE.Color();
    for (let i = 0; i < list.length; i++) {
      // wetter = a fresher green near the water; a little spread per plant
      const p = list[i]!;
      const fresh = Math.max(0, 1 - p.d / 6);
      const j = 0.92 + 0.16 * rnd();
      tint.setRGB(j * (0.95 - 0.05 * fresh), j * (1 + 0.08 * fresh), j * (0.95 - 0.04 * fresh));
      mesh.setColorAt(i, tint);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    const place = (i: number): void => {
      const p = list[i]!;
      dummy.position.set(p.x, drawnAt(p.x, p.z) - (kind === 'tree' ? 0.15 : 0.05), p.z);
      dummy.rotation.set(0, p.yaw, 0);
      dummy.scale.setScalar(p.s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    };
    for (let i = 0; i < list.length; i++) place(i);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    meshes.push({ mesh, place, n: list.length });
    group.add(mesh);
    if (kind === 'tree') stats.trees = list.length; else if (kind === 'bush') stats.bushes = list.length; else stats.plants = list.length;
  })).then(() => {
    stats.ready = true;
    stats.ms = +(performance.now() - t0).toFixed(1);
  });
  return { stats, follow };
}
