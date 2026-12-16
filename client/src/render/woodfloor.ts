/**
 * GFX-WOODFLOOR (LIVEOPS; placement in woodfloor-model.ts / woodfloor-env.ts, art in woodfloor-art.ts): the forest
 * floor of v2 Moontrail worlds — needle and leaf litter, ferns, stumps, fallen branches, toadstools, cones, mossy
 * stones — under the woods (the same density field the groves follow). One InstancedMesh per kind (≤ 7 draws), filled
 * from a deterministic cell grid round the camera within FLOOR.reach[quality] m and refilled when the camera has moved
 * a few metres; cells are computed once and cached. Litter and stones tilt to the ground slope; litter fades into the
 * grass at its rim (vertex alpha). Off on Low graphics and battery saver. ?woodfloor=0 off.
 */
import * as THREE from 'three';
import type { Game } from '@shared/types.ts';
import { cellItems, cellsAround, FLOOR, FLOOR_KINDS, keptAt, woodfloorOn, type FloorEnv, type FloorItem, type FloorKind } from './woodfloor-model.ts';
import { floorEnv } from './woodfloor-env.ts';
import { floorGeometry, floorTint } from './woodfloor-art.ts';
import { fx } from './fx.ts';
import { windU } from './wind.ts';
import { v1TreesVersion } from './world2/v1-countryside-env.ts'; // ==== WORLD ==== W122 V1-COUNTRYSIDE

/** Instances per kind at most (the reach disc at Ultra holds ~1 600 items in all, litter the most). */
const CAP: Record<FloorKind, number> = { litter: 900, fern: 600, stump: 260, branch: 300, toadstool: 220, cones: 300, stone: 300 };
/** Refill after the camera moved this far (m). */
const MOVE_M = 6;
/** Cells kept in the cache. */
const CACHE_MAX = 4000;

export class WoodFloor {
  /** For specs (window.__tfWoodFloor). */
  readonly info = {
    on: true, reach: 0, items: 0, byKind: {} as Partial<Record<FloorKind, number>>, hidden: false, refills: 0,
    /** For specs: the densest walkable wood of a region within `r` m of (x, z), on a 10 m grid. */
    find: (region: string, x: number, z: number, r: number): { x: number; z: number; d: number } | null => {
      const env = this.env;
      if (!env) return null;
      let best: { x: number; z: number; d: number } | null = null;
      for (let gx = x - r; gx <= x + r; gx += 10) for (let gz = z - r; gz <= z + r; gz += 10) {
        if (env.region(gx, gz) !== region || !env.ok(gx, gz)) continue;
        const d = env.density(gx, gz);
        if (!best || d > best.d) best = { x: gx, z: gz, d };
      }
      return best;
    },
  };
  private readonly root = new THREE.Group();
  private readonly meshes = new Map<FloorKind, THREE.InstancedMesh>();
  private readonly cells = new Map<string, FloorItem[]>();
  private env: FloorEnv | null = null;
  private key = '';
  private last = { x: Infinity, z: Infinity, reach: -1 };
  private readonly dummy = new THREE.Object3D();
  private readonly col = new THREE.Color();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly n = new THREE.Vector3();
  private readonly q = new THREE.Quaternion();
  private readonly qy = new THREE.Quaternion();

  constructor(scene: THREE.Scene, search: string) {
    this.info.on = woodfloorOn(search);
    this.root.name = 'tf-woodfloor';
    if (!this.info.on) return;
    const solid = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95, metalness: 0, side: THREE.DoubleSide });
    // litter: soft rim (vertex alpha), drawn after the ground, never writes depth (no sorting fights between patches)
    const litter = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    // W2: fern fronds lean downwind and flutter (the world wind, gusts too); the base stays put
    const fernMat = solid.clone();
    fernMat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uTfTime: fx.time, uTfWind: windU.dir, uTfStr: windU.str, uTfGust: windU.gust, uTfSway: windU.sway });
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTfTime;\nuniform vec2 uTfWind;\nuniform float uTfStr;\nuniform float uTfGust;\nuniform float uTfSway;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
  #ifdef USE_INSTANCING
  {
    // the world wind seen in this instance's frame (rotation + uniform scale: transpose / scale² inverts it)
    mat3 im = mat3(instanceMatrix);
    float sc2 = dot(im[0], im[0]);
    vec3 wl = transpose(im) * vec3(uTfWind.x, 0.0, uTfWind.y) / sc2;
    float ph = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.23;
    float lean = 0.1 * uTfStr + 0.12 * uTfGust + 0.035 * sin(uTfTime * 2.3 + ph) * (0.4 + uTfStr);
    float h = clamp(transformed.y / 0.45, 0.0, 1.6);
    transformed += wl * lean * h * h * uTfSway;
  }
  #endif`);
    };
    for (const kind of FLOOR_KINDS) {
      const m = new THREE.InstancedMesh(floorGeometry(kind), kind === 'litter' ? litter : kind === 'fern' ? fernMat : solid, CAP[kind]);
      m.name = `tf-woodfloor-${kind}`;
      m.count = 0;
      m.frustumCulled = false; // the instances spread round the camera; the bounding sphere of one would cull them all
      m.castShadow = false;
      m.receiveShadow = true;
      m.raycast = () => undefined;
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(CAP[kind] * 3).fill(1), 3);
      if (kind === 'litter') m.renderOrder = -1;
      this.meshes.set(kind, m);
      this.root.add(m);
    }
    scene.add(this.root);
    (window as unknown as { __tfWoodFloor?: unknown }).__tfWoodFloor = this.info;
  }

  update(game: Game, cam: THREE.Vector3): void {
    if (!this.info.on) return;
    const st = game.state;
    const key = `${st.seed}|${st.mapId}|${st.worldV ?? 1}|${(st.builds ?? []).length}|${st.worldV === 2 ? '' : v1TreesVersion()}`; // ==== WORLD ==== W122: + the v1 trees once placed
    if (key !== this.key) {
      this.key = key;
      this.env = floorEnv(st);
      this.cells.clear();
      this.last.reach = -1;
    }
    const reach = this.env && !st.batterySaver && !this.info.hidden ? FLOOR.reach[st.quality] ?? 0 : 0;
    this.root.visible = reach > 0;
    this.info.reach = reach;
    if (!reach || !this.env) return;
    const share = FLOOR.share[st.quality] ?? 1;
    if (reach === this.last.reach && Math.hypot(cam.x - this.last.x, cam.z - this.last.z) < MOVE_M) return;
    this.last = { x: cam.x, z: cam.z, reach };
    this.refill(game, cam, reach, share);
  }

  private items(cx: number, cz: number, seed: number): FloorItem[] {
    const k = `${cx},${cz}`;
    let it = this.cells.get(k);
    if (!it) {
      if (this.cells.size > CACHE_MAX) this.cells.clear();
      it = cellItems(this.env!, seed, cx, cz);
      this.cells.set(k, it);
    }
    return it;
  }

  private refill(game: Game, cam: THREE.Vector3, reach: number, share: number): void {
    this.info.refills++;
    const count: Partial<Record<FloorKind, number>> = {};
    const h = (x: number, z: number) => game.heightAt(x, z);
    // nearest cells first, so a full kind drops the far ones
    const cells = cellsAround(cam.x, cam.z, reach).sort((a, b) =>
      Math.hypot((a[0] + 0.5) * FLOOR.cell - cam.x, (a[1] + 0.5) * FLOOR.cell - cam.z) - Math.hypot((b[0] + 0.5) * FLOOR.cell - cam.x, (b[1] + 0.5) * FLOOR.cell - cam.z));
    let total = 0;
    for (const [cx, cz] of cells) {
      for (const it of this.items(cx, cz, game.state.seed)) {
        const dist = Math.hypot(it.x - cam.x, it.z - cam.z);
        if (dist > reach || (it.kind === 'litter' && dist > FLOOR.litterReach) || !keptAt(it, share)) continue;
        const i = count[it.kind] ?? 0;
        if (i >= CAP[it.kind]) continue;
        const m = this.meshes.get(it.kind)!;
        const y = h(it.x, it.z);
        this.qy.setFromAxisAngle(this.up, it.yaw);
        if (it.kind === 'litter' || it.kind === 'stone' || it.kind === 'branch' || it.kind === 'cones') {
          // lie on the slope: the ground normal from the heights 1 m round
          this.n.set(h(it.x - 1, it.z) - h(it.x + 1, it.z), 2, h(it.x, it.z - 1) - h(it.x, it.z + 1)).normalize();
          this.q.setFromUnitVectors(this.up, this.n).multiply(this.qy);
          this.dummy.quaternion.copy(this.q);
        } else this.dummy.quaternion.copy(this.qy);
        this.dummy.position.set(it.x, y - (it.kind === 'stump' || it.kind === 'stone' ? 0.06 : 0), it.z);
        this.dummy.scale.setScalar(it.s);
        this.dummy.updateMatrix();
        m.setMatrixAt(i, this.dummy.matrix);
        m.setColorAt(i, floorTint(it.kind, it.needles, it.tint, this.col, it.rust));
        count[it.kind] = i + 1;
        total++;
      }
    }
    for (const kind of FLOOR_KINDS) {
      const m = this.meshes.get(kind)!;
      m.count = count[kind] ?? 0;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    this.info.items = total;
    this.info.byKind = count;
  }
}
