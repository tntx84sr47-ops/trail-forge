/**
 * GFX-QUARRY (LIVEOPS; placement in quarry-model.ts on GFX-WOODCRAFT's ground rules, art in quarry-art.ts): the stone
 * work in the v2 Moontrail hills. Q1: a quarry worked into a steep slope a short walk out of a village (two by the
 * Ridge village): the stepped face of fresh-cut stone and its weathered top, the dusty floor in front, a spoil heap,
 * squared blocks stacked ready, a hauling sledge with a block on it and shear legs with a block in the sling. Built
 * once per world (and when the standing trees change), clear of the woodcraft sites and the fire scars; drawn within
 * QUARRY.reach[quality]: 6 draws. Q2: beside each face a lime kiln (a squat rubble tower with its arched draw-hole),
 * its heap of burnt lime and brushwood (3 draws); the firing ones smoke (the campfire's smoke, one draw each) and glow
 * at the draw-hole and the pot at night (one additive point draw, the charcoal kilns' glow shader). Q3: dry-stone walls
 * round the Meadow village's crop fields (GFX-FIELDS' own layout), a gate toward the village, heaps of stones picked
 * off the fields at some corners: 3 instanced draws within WALLS.reach. Q4: a round dry-stone sheep fold on open ground
 * by each village (the same wall pieces round a ring, a gate toward the village, a stone trough inside): +1 draw. None on Low or battery saver; ?quarry=0 off.
 */
import * as THREE from 'three';
import type { Game } from '@shared/types.ts';
import { TreeIndex } from './windthrow-model.ts';
import { burns } from './burns-model.ts';
import { beeYards, cuttings, hearths, partAt, type WoodEnv } from './woodcraft-model.ts';
import { woodEnv } from './woodcraft-env.ts';
import { v1WoodEnv } from './v1-wood-env.ts';
import { FOLD, QUARRY, WALLS, fieldWalls, foldGapHalf, foldPieces, folds, quarries, quarryOn, type Fold, type Quarry, type Walls } from './quarry-model.ts';
import { wallEnv } from './quarry-env.ts';
import { LIME_KILN, blockStackGeometry, brushGeometry, gateGeometry, stoneHeapGeometry, troughGeometry, wallPieceGeometry, floorGeometry, limeHeapGeometry, limeKilnGeometry, rockFaceGeometry, rockMaterial, shearLegsGeometry, sledgeGeometry, spoilGeometry } from './quarry-art.ts';

import { GLOW_FRAG, GLOW_VERT } from './woodcraft.ts';
import { createSmokeFx } from './campfire-fx.ts';
import { fx } from './fx.ts';

const CAP = 16;
const WALL_CAP = 1400;
const SMOKE_SCALE = 1.7;
const SMOKE_ALPHA = 2.6;
const MOVE_M = 10;

export class QuarryLayer {
  /** For specs (window.__tfQuarry). */
  readonly info = {
    on: true, reach: 0, hidden: false, trees: 0, quarries: [] as Quarry[],
    shown: { quarries: 0, faceTris: 0, spoil: 0, stacks: 0, sledges: 0, legs: 0, kilns: 0, smoke: 0, glow: 0, walls: 0, gates: 0, heaps: 0, folds: 0 },
    /** Q4: the sheep folds, one per village. */
    folds: [] as Fold[],
    /** Q3: the walls of the Meadow fields (all of them; drawn within WALLS.reach). */
    walls: { pieces: [], gates: [], heaps: [] } as Walls,
    /** The nearest quarry to (x, z), for specs. */
    near: (x: number, z: number): Quarry | null => {
      let best: Quarry | null = null, bd = Infinity;
      for (const q of this.list ?? []) {
        const d = Math.hypot(q.x - x, q.z - z);
        if (d < bd) { bd = d; best = q; }
      }
      return best;
    },
  };
  private readonly root = new THREE.Group();
  private readonly rock: THREE.Mesh;
  private readonly floor: THREE.Mesh;
  private readonly spoil: THREE.InstancedMesh;
  private readonly stack: THREE.InstancedMesh;
  private readonly sledge: THREE.InstancedMesh;
  private readonly legs: THREE.InstancedMesh;
  private readonly kiln: THREE.InstancedMesh;
  private readonly lime: THREE.InstancedMesh;
  private readonly brush: THREE.InstancedMesh;
  private readonly smokes: THREE.Points[] = [];
  private readonly glow: THREE.Points;
  private readonly px = { value: 400 };
  private readonly wall: THREE.InstancedMesh;
  private readonly gate: THREE.InstancedMesh;
  private readonly heap: THREE.InstancedMesh;
  private readonly trough: THREE.InstancedMesh;
  private wallKey = '';
  private env: WoodEnv | null = null;
  private trees: TreeIndex | null = null;
  private treeSrc: { mesh: THREE.Object3D | null; count: number } = { mesh: null, count: -1 };
  private readonly scene: THREE.Scene;
  private seed = 0;
  private key = '';
  private list: Quarry[] | null = null;
  private last = { x: Infinity, z: Infinity, reach: -1 };
  private shownKey = '';
  private readonly dummy = new THREE.Object3D();
  private readonly col = new THREE.Color();

  constructor(scene: THREE.Scene, search: string) {
    this.scene = scene;
    this.info.on = quarryOn(search);
    this.root.name = 'tf-quarry';
    const solid = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.97, metalness: 0, side: THREE.DoubleSide });
    this.rock = new THREE.Mesh(new THREE.BufferGeometry(), rockMaterial());
    this.rock.name = 'tf-quarry-rock';
    this.rock.castShadow = true;
    this.rock.receiveShadow = true;
    this.rock.frustumCulled = false;
    this.rock.raycast = () => undefined;
    this.root.add(this.rock);
    const groundMat = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.floor = new THREE.Mesh(new THREE.BufferGeometry(), groundMat);
    this.floor.renderOrder = -1;
    this.floor.receiveShadow = true;
    this.floor.frustumCulled = false;
    this.floor.raycast = () => undefined;
    this.root.add(this.floor);
    this.spoil = new THREE.InstancedMesh(spoilGeometry(), solid, CAP);
    this.stack = new THREE.InstancedMesh(blockStackGeometry(), solid, CAP);
    this.sledge = new THREE.InstancedMesh(sledgeGeometry(), solid, CAP);
    this.legs = new THREE.InstancedMesh(shearLegsGeometry(), solid, CAP);
    this.kiln = new THREE.InstancedMesh(limeKilnGeometry(), solid, CAP);
    this.lime = new THREE.InstancedMesh(limeHeapGeometry(), solid, CAP);
    this.brush = new THREE.InstancedMesh(brushGeometry(), solid, CAP);
    this.glow = new THREE.Points(new THREE.BufferGeometry(), new THREE.ShaderMaterial({
      uniforms: { uTime: fx.time, uPx: this.px, uDay: fx.day },
      vertexShader: GLOW_VERT,
      fragmentShader: GLOW_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }));
    this.glow.name = 'tf-quarry-glow';
    this.glow.frustumCulled = false;
    this.glow.renderOrder = 2;
    this.glow.raycast = () => undefined;
    const gsize = new THREE.Vector2(), gpx = this.px;
    this.glow.onBeforeRender = (renderer, _s, camera) => {
      renderer.getDrawingBufferSize(gsize);
      gpx.value = gsize.y * 0.5 * ((camera as THREE.PerspectiveCamera).projectionMatrix.elements[5] ?? 1.7);
    };
    this.root.add(this.glow);
    this.wall = new THREE.InstancedMesh(wallPieceGeometry(), solid, WALL_CAP);
    this.gate = new THREE.InstancedMesh(gateGeometry(), solid, 64);
    this.heap = new THREE.InstancedMesh(stoneHeapGeometry(), solid, 128);
    this.trough = new THREE.InstancedMesh(troughGeometry(), solid, 16);
    for (const m of [this.spoil, this.stack, this.sledge, this.legs, this.kiln, this.lime, this.brush, this.wall, this.gate, this.heap, this.trough]) {
      m.count = 0;
      m.frustumCulled = false;
      m.raycast = () => undefined;
      m.receiveShadow = true;
      m.castShadow = true;
      this.root.add(m);
    }
    if (!this.info.on) return;
    scene.add(this.root);
    (window as unknown as { __tfQuarry?: unknown }).__tfQuarry = this.info;
  }

  update(game: Game, cam: THREE.Vector3): void {
    if (!this.info.on) return;
    const st = game.state;
    const key = `${st.seed}|${st.mapId}|${st.worldV ?? 1}|${st.villages.length}|${st.worldV === 2 ? 0 : st.builds?.length ?? 0}`;
    if (key !== this.key) {
      this.key = key;
      this.env = woodEnv(st) ?? v1WoodEnv(st); // GFX-FAMILY-LAND: the family (v1) world too
      this.seed = st.seed;
      this.list = null;
      this.last.reach = -1;
      const we = wallEnv(st);
      this.info.walls = we ? fieldWalls(we.fields, st.seed, we.village, we.blocked) : { pieces: [], gates: [], heaps: [] };
      this.wallKey = '';
    }
    this.syncTrees();
    if (this.env && this.trees && !this.list) {
      // keep clear of the fire scars and the woodcraft sites (placed with the same rules and trees)
      const scars = burns(this.env, this.seed, this.trees).map((b) => ({ x: b.x, z: b.z, r: b.r * 1.3 }));
      const hs = hearths(this.env, this.seed, this.trees, scars);
      const cs = cuttings(this.env, this.seed, this.trees, [...hs, ...scars]);
      const ys = beeYards(this.env, this.seed, this.trees, [...hs, ...cs, ...scars]);
      const sites = [...hs, ...cs, ...ys].map((s) => ({ x: s.x, z: s.z, r: 10 }));
      this.list = quarries(this.env, this.seed, this.trees, [...scars, ...sites]);
      this.info.quarries = this.list;
      this.info.folds = folds(this.env, this.seed, this.trees, [...scars, ...sites, ...this.list.map((q) => ({ x: q.x, z: q.z, r: 22 }))]);
      this.wallKey = '';
    }
    const reach = this.list && !st.batterySaver && !this.info.hidden ? QUARRY.reach[st.quality] ?? 0 : 0;
    this.info.reach = reach;
    this.root.visible = reach > 0;
    if (!reach) return;
    if (reach === this.last.reach && Math.hypot(cam.x - this.last.x, cam.z - this.last.z) < MOVE_M) return;
    this.last = { x: cam.x, z: cam.z, reach };
    this.refill(game, cam, reach);
    this.refillWalls(game, cam, WALLS.reach[st.quality] ?? 0);
  }

  /** The standing trees (the forest's tree colliders): none on a quarry's floor or face. */
  private syncTrees(): void {
    const m = this.scene.getObjectByName('tree-colliders') as THREE.InstancedMesh | undefined;
    if (!m) return;
    if (m === this.treeSrc.mesh && m.count === this.treeSrc.count) return;
    this.treeSrc = { mesh: m, count: m.count };
    const pts: { x: number; z: number }[] = [];
    const e = m.instanceMatrix.array;
    for (let i = 0; i < m.count; i++) pts.push({ x: e[i * 16 + 12]!, z: e[i * 16 + 14]! });
    this.trees = new TreeIndex(pts);
    this.info.trees = pts.length;
    this.list = null;
    this.last.reach = -1;
  }

  private groundMin(h: (x: number, z: number) => number, x: number, z: number): number {
    return Math.min(h(x, z), h(x + 0.8, z), h(x - 0.8, z), h(x, z + 0.8), h(x, z - 0.8));
  }

  private place(mesh: THREE.InstancedMesh, i: number, q: Quarry, lx: number, lz: number, turn: number, h: (x: number, z: number) => number, sink = 0.05): void {
    const p = partAt(q, lx, lz);
    this.dummy.position.set(p.x, this.groundMin(h, p.x, p.z) - sink, p.z);
    this.dummy.rotation.set(0, q.yaw + turn, 0);
    this.dummy.scale.setScalar(1);
    this.dummy.updateMatrix();
    mesh.setMatrixAt(i, this.dummy.matrix);
    const v = 0.9 + 0.2 * q.tint;
    mesh.setColorAt(i, this.col.setRGB(v, v, v));
  }

  /** Q3: the wall pieces, gates and stone heaps within reach of the camera. */
  private refillWalls(game: Game, cam: THREE.Vector3, reach: number): void {
    const h = (x: number, z: number) => game.heightAt(x, z);
    const W = this.info.walls;
    const inR = (p: { x: number; z: number }) => Math.hypot(p.x - cam.x, p.z - cam.z) <= reach;
    // the field walls and the sheep folds share the pieces; a fold's gateway gets the gate, narrowed to its gap
    const fs = this.info.folds.filter((f) => Math.hypot(f.x - cam.x, f.z - cam.z) <= reach);
    const pieces = [...W.pieces.filter(inR), ...fs.flatMap(foldPieces)].slice(0, WALL_CAP);
    const gates = [...W.gates.filter(inR).map((g) => ({ ...g, w: 1 })), ...fs.map((f) => {
      const p = partAt(f, 0, FOLD.r);
      return { x: p.x, z: p.z, yaw: f.yaw + Math.PI / 2, w: (foldGapHalf() + 0.1) / 1.72 };
    })].slice(0, 64);
    const heaps = W.heaps.filter(inR).slice(0, 128);
    const key = `${pieces.length}|${gates.length}|${heaps.length}|${fs.length}|${pieces[0]?.x ?? 0}|${pieces[pieces.length - 1]?.z ?? 0}`;
    if (key === this.wallKey) return;
    this.wallKey = key;
    const put = (m: THREE.InstancedMesh, i: number, x: number, z: number, yaw: number, sx: number, sy: number, k: number, sink: number) => {
      const y = Math.min(h(x, z), h(x + Math.sin(yaw) * sx, z + Math.cos(yaw) * sx), h(x - Math.sin(yaw) * sx, z - Math.cos(yaw) * sx));
      this.dummy.position.set(x, y - sink, z);
      // the pieces' own x runs along the wall: turn it onto the wall's direction
      this.dummy.rotation.set(0, yaw - Math.PI / 2, 0);
      this.dummy.scale.set(sx, sy, 1);
      this.dummy.updateMatrix();
      m.setMatrixAt(i, this.dummy.matrix);
      const v = 0.88 + 0.24 * k;
      m.setColorAt(i, this.col.setRGB(v, v, v));
    };
    pieces.forEach((p, i) => put(this.wall, i, p.x, p.z, p.yaw, p.s, 0.9 + 0.2 * ((p.x * 7.3 + p.z * 3.1) % 1 + 1) % 1, ((p.x * 1.7 + p.z) % 1 + 1) % 1, 0.08));
    gates.forEach((g, i) => put(this.gate, i, g.x, g.z, g.yaw, g.w, 1, 0.5, 0.05));
    fs.forEach((f, i) => {
      const p = partAt(f, 0, -FOLD.trough);
      put(this.trough, i, p.x, p.z, f.yaw + Math.PI / 2, 1, 1, 0.5, 0.04);
    });
    this.trough.count = fs.length;
    this.info.shown.folds = fs.length;
    heaps.forEach((q, i) => {
      put(this.heap, i, q.x, q.z, q.x * 3.1, q.s, q.s, 0.5, 0.05);
    });
    this.wall.count = pieces.length;
    this.gate.count = gates.length;
    this.heap.count = heaps.length;
    for (const m of [this.wall, this.gate, this.heap, this.trough]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    this.info.shown.walls = pieces.length;
    this.info.shown.gates = gates.length;
    this.info.shown.heaps = heaps.length;
  }

  private refill(game: Game, cam: THREE.Vector3, reach: number): void {
    const h = (x: number, z: number) => game.heightAt(x, z);
    const near = (this.list ?? []).filter((q) => Math.hypot(q.x - cam.x, q.z - cam.z) <= reach).slice(0, CAP);
    const sk = near.map((q) => `${q.x.toFixed(1)},${q.z.toFixed(1)}`).join('|');
    if (sk === this.shownKey) return;
    this.shownKey = sk;
    this.rock.geometry.dispose();
    this.rock.geometry = rockFaceGeometry(near, h);
    this.floor.geometry.dispose();
    this.floor.geometry = floorGeometry(near, h);
    near.forEach((q, i) => {
      this.place(this.spoil, i, q, QUARRY.spoil.x, QUARRY.spoil.z, 0.4 + q.tint, h, 0.1);
      this.place(this.stack, i, q, QUARRY.blocks.x, QUARRY.blocks.z, 0.2 - 0.4 * q.tint, h);
      // the sledge points off down the floor, its rope ahead (away from the face)
      this.place(this.sledge, i, q, QUARRY.sledge.x, QUARRY.sledge.z, Math.PI + 0.3 * (q.tint - 0.5), h, 0.03);
      this.place(this.legs, i, q, QUARRY.legs.x, QUARRY.legs.z, q.tint * 2, h, 0);
      // Q2: the lime kiln (sunk to its lowest ground, the draw-hole down the floor), its lime and brushwood
      this.place(this.kiln, i, q, QUARRY.kiln.x, QUARRY.kiln.z, 0, h, 0.15);
      this.place(this.lime, i, q, QUARRY.lime.x, QUARRY.lime.z, q.tint * 3, h, 0.05);
      this.place(this.brush, i, q, QUARRY.brush.x, QUARRY.brush.z, 0.4 + q.tint, h, 0.05);
    });
    // the firing kilns: smoke from the pot, at night the draw-hole and the pot glow
    const gpos: number[] = [], gph: number[] = [];
    let nsm = 0;
    for (const q of near) {
      if (!q.burning) continue;
      const k = partAt(q, QUARRY.kiln.x, QUARRY.kiln.z);
      const ky = this.groundMin(h, k.x, k.z) - 0.15;
      const zf = -(LIME_KILN.r0 + (LIME_KILN.r1 - LIME_KILN.r0) * (LIME_KILN.archH / LIME_KILN.h) * 0.5) - 0.3;
      const arch = partAt(q, QUARRY.kiln.x, QUARRY.kiln.z + zf);
      const fire = partAt(q, QUARRY.kiln.x + 0.2, QUARRY.kiln.z + zf + 0.1);
      gpos.push(arch.x, ky + LIME_KILN.archH * 0.45, arch.z, fire.x, ky + LIME_KILN.archH * 0.2, fire.z, k.x, ky + LIME_KILN.h - 0.2, k.z);
      gph.push(q.tint, q.tint + 0.61, q.tint + 0.37);
      let sm = this.smokes[nsm];
      if (!sm) {
        sm = createSmokeFx(SMOKE_SCALE, SMOKE_ALPHA);
        this.smokes.push(sm);
        this.root.add(sm);
      }
      // the smoke's puffs start 1.05 (× its scale) above its origin: start them at the pot
      sm.position.set(k.x, ky + LIME_KILN.h - 1.05 * SMOKE_SCALE, k.z);
      sm.visible = true;
      nsm++;
    }
    for (let i = nsm; i < this.smokes.length; i++) this.smokes[i]!.visible = false;
    const gg = new THREE.BufferGeometry();
    gg.setAttribute('position', new THREE.Float32BufferAttribute(gpos, 3));
    gg.setAttribute('aPhase', new THREE.Float32BufferAttribute(gph, 1));
    this.glow.geometry.dispose();
    this.glow.geometry = gg;
    this.glow.visible = gpos.length > 0;
    for (const m of [this.spoil, this.stack, this.sledge, this.legs, this.kiln, this.lime, this.brush]) {
      m.count = near.length;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    this.info.shown = {
      quarries: near.length,
      faceTris: (this.rock.geometry.getAttribute('position')?.count ?? 0) / 3,
      spoil: near.length, stacks: near.length, sledges: near.length, legs: near.length,
      kilns: near.length, smoke: nsm, glow: gpos.length / 3,
      walls: this.info.shown.walls, gates: this.info.shown.gates, heaps: this.info.shown.heaps, folds: this.info.shown.folds,
    };
  }
}
