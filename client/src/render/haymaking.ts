/**
 * GFX-HAYMAKING (LIVEOPS; placement in haymaking-model.ts on GFX-WOODCRAFT's ground rules and GFX-FIELDS' crop
 * fields, art in haymaking-art.ts): the hay meadows of the v2 Moontrail villages. H1: the meadows, part mown — pale
 * stubble swaths over the ground (one merged mesh for the meadows in reach), the newest cut hay raked into windrows,
 * the older piled into rows of haycocks (2 instanced draws). H2: a big thatched hayrick by each village's nearest
 * meadow (1 draw). H3: hay hung to dry on racks outside each meadow's unmown side, a scythe and a rake left lying
 * where the mowers stopped (2 draws). Built once per world (and when the standing trees change), clear of the woodcraft and quarry sites,
 * the folds and the fire scars; drawn within HAY.reach[quality]. None on Low or battery saver; ?haymaking=0 off.
 */
import * as THREE from 'three';
import type { Game } from '@shared/types.ts';
import { TreeIndex } from './windthrow-model.ts';
import { burns } from './burns-model.ts';
import { beeYards, cuttings, hearths, partAt, type WoodEnv } from './woodcraft-model.ts';
import { woodEnv } from './woodcraft-env.ts';
import { v1WoodEnv } from './v1-wood-env.ts';
import { folds, quarries } from './quarry-model.ts';
import { wallEnv } from './quarry-env.ts';
import type { Field } from './fields-model.ts';
import { HAY, hayRacks, haymakingOn, hayRows, meadows, mowersRest, ricks, swaths, type HayRack, type Meadow, type Rick } from './haymaking-model.ts';
import { WINDROW_L, hayRackGeometry, haycockGeometry, hayrickGeometry, mowersToolsGeometry, stubbleColour, windrowGeometry } from './haymaking-art.ts';

const ROW_CAP = 96;
const COCK_CAP = 400;
const RICK_CAP = 8;
const RACK_CAP = 32;
const MOVE_M = 10;

export class Haymaking {
  /** For specs (window.__tfHaymaking). */
  readonly info = {
    on: true, reach: 0, hidden: false, trees: 0,
    meadows: [] as Meadow[],
    ricks: [] as Rick[],
    /** H3: the drying racks beside the meadows. */
    racks: [] as HayRack[],
    shown: { meadows: 0, stubbleTris: 0, windrows: 0, cocks: 0, ricks: 0, racks: 0, tools: 0 },
  };
  private readonly root = new THREE.Group();
  private readonly stubble: THREE.Mesh;
  private readonly windrow: THREE.InstancedMesh;
  private readonly cock: THREE.InstancedMesh;
  private readonly rick: THREE.InstancedMesh;
  private readonly rack: THREE.InstancedMesh;
  private readonly tools: THREE.InstancedMesh;
  private env: WoodEnv | null = null;
  private fields: Field[] = [];
  private trees: TreeIndex | null = null;
  private treeSrc: { mesh: THREE.Object3D | null; count: number } = { mesh: null, count: -1 };
  private readonly scene: THREE.Scene;
  private seed = 0;
  private key = '';
  private list: Meadow[] | null = null;
  private last = { x: Infinity, z: Infinity, reach: -1 };
  private shownKey = '';
  private readonly dummy = new THREE.Object3D();
  private readonly col = new THREE.Color();

  constructor(scene: THREE.Scene, search: string) {
    this.scene = scene;
    this.info.on = haymakingOn(search);
    this.root.name = 'tf-haymaking';
    const solid = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1, metalness: 0, side: THREE.DoubleSide });
    const ground = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.stubble = new THREE.Mesh(new THREE.BufferGeometry(), ground);
    this.stubble.name = 'tf-hay-stubble';
    this.stubble.receiveShadow = true;
    this.stubble.frustumCulled = false;
    this.stubble.raycast = () => undefined;
    this.root.add(this.stubble);
    // hay is soft: smooth shading (no facets), a little sheen-less
    const hay = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, side: THREE.DoubleSide });
    this.windrow = new THREE.InstancedMesh(windrowGeometry(), hay, ROW_CAP);
    this.cock = new THREE.InstancedMesh(haycockGeometry(), hay, COCK_CAP);
    this.rick = new THREE.InstancedMesh(hayrickGeometry(), solid, RICK_CAP);
    this.rack = new THREE.InstancedMesh(hayRackGeometry(), hay, RACK_CAP);
    this.tools = new THREE.InstancedMesh(mowersToolsGeometry(), solid, RACK_CAP);
    for (const m of [this.windrow, this.cock, this.rick, this.rack, this.tools]) {
      m.count = 0;
      m.frustumCulled = false;
      m.raycast = () => undefined;
      m.receiveShadow = true;
      m.castShadow = true;
      this.root.add(m);
    }
    if (!this.info.on) return;
    scene.add(this.root);
    (window as unknown as { __tfHaymaking?: unknown }).__tfHaymaking = this.info;
  }

  update(game: Game, cam: THREE.Vector3): void {
    if (!this.info.on) return;
    const st = game.state;
    const key = `${st.seed}|${st.mapId}|${st.worldV ?? 1}|${st.villages.length}|${st.worldV === 2 ? 0 : st.builds?.length ?? 0}`;
    if (key !== this.key) {
      this.key = key;
      this.env = woodEnv(st) ?? v1WoodEnv(st); // GFX-FAMILY-LAND: the family (v1) world too
      this.fields = wallEnv(st)?.fields ?? [];
      this.seed = st.seed;
      this.list = null;
      this.last.reach = -1;
    }
    this.syncTrees();
    if (this.env && this.trees && !this.list) {
      const scars = burns(this.env, this.seed, this.trees).map((b) => ({ x: b.x, z: b.z, r: b.r * 1.3 }));
      const hs = hearths(this.env, this.seed, this.trees, scars);
      const cs = cuttings(this.env, this.seed, this.trees, [...hs, ...scars]);
      const ys = beeYards(this.env, this.seed, this.trees, [...hs, ...cs, ...scars]);
      const sites = [...hs, ...cs, ...ys].map((s) => ({ x: s.x, z: s.z, r: 10 }));
      const qs = quarries(this.env, this.seed, this.trees, [...scars, ...sites]);
      const fs = folds(this.env, this.seed, this.trees, [...scars, ...sites, ...qs.map((q) => ({ x: q.x, z: q.z, r: 22 }))]);
      this.list = meadows(this.env, this.seed, this.fields, this.trees, [...scars, ...sites, ...qs.map((q) => ({ x: q.x, z: q.z, r: 22 })), ...fs.map((f) => ({ x: f.x, z: f.z, r: 10 }))]);
      this.info.meadows = this.list;
      this.info.ricks = ricks(this.env, this.list);
      const env = this.env;
      this.info.racks = this.list.flatMap((m) => hayRacks(env, m));
      this.shownKey = '';
    }
    const reach = this.list && !st.batterySaver && !this.info.hidden ? HAY.reach[st.quality] ?? 0 : 0;
    this.info.reach = reach;
    this.root.visible = reach > 0;
    if (!reach) return;
    if (reach === this.last.reach && Math.hypot(cam.x - this.last.x, cam.z - this.last.z) < MOVE_M) return;
    this.last = { x: cam.x, z: cam.z, reach };
    this.refill(game, cam, reach);
  }

  /** The standing trees (the forest's tree colliders): none in a meadow. */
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

  private refill(game: Game, cam: THREE.Vector3, reach: number): void {
    const h = (x: number, z: number) => game.heightAt(x, z);
    const near = (this.list ?? []).filter((m) => Math.hypot(m.x - cam.x, m.z - cam.z) <= reach + Math.hypot(m.len, m.wid) / 2);
    const rk = this.info.ricks.filter((r) => Math.hypot(r.x - cam.x, r.z - cam.z) <= reach).slice(0, RICK_CAP);
    const key = near.map((m) => `${m.x.toFixed(1)},${m.z.toFixed(1)}`).join('|') + `#${rk.length}`;
    if (key === this.shownKey) return;
    this.shownKey = key;
    // the stubble: a 1 m grid over each meadow's mown swaths, just over the ground
    const pos: number[] = [], col: number[] = [], idx: number[] = [];
    for (const m of near) {
      const { mown } = swaths(m);
      const w = mown * HAY.swath, x0 = -m.wid / 2;
      const nx = Math.max(2, Math.round(w / 0.8)), nz = Math.max(2, Math.round(m.len / 1.2));
      const base = pos.length / 3;
      for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
        const lx = x0 + (w * i) / nx, lz = -m.len / 2 + (m.len * j) / nz;
        // the outer edges ragged: the mowers' strokes never end in a straight line
        const rag = i === 0 || i === nx || j === 0 || j === nz ? 0.35 * Math.sin(i * 12.9 + j * 7.7 + m.x) : 0;
        const p = partAt(m, lx + (i === 0 ? rag : i === nx ? -Math.abs(rag) : 0), lz + (j === 0 ? Math.abs(rag) : j === nz ? -Math.abs(rag) : 0));
        pos.push(p.x, h(p.x, p.z) + 0.05, p.z);
        const sw = (lx - x0) / HAY.swath;
        col.push(...stubbleColour(sw % 1, i * 31 + j * 7 + Math.round(m.x), Math.floor(sw)));
      }
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
        const a = base + j * (nx + 1) + i, c = a + nx + 1;
        idx.push(a, c, a + 1, a + 1, c, c + 1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    this.stubble.geometry.dispose();
    this.stubble.geometry = g;
    // the cut hay: windrows (scaled to their length, sitting on the lowest ground along them) and haycocks
    let nw = 0, nc = 0;
    for (const m of near) {
      const { windrows, cocks } = hayRows(m);
      for (const r of windrows) {
        if (nw >= ROW_CAP) break;
        const mid = partAt(m, r.x, (r.z0 + r.z1) / 2), a = partAt(m, r.x, r.z0), b = partAt(m, r.x, r.z1);
        // the ridge follows the ground only as a straight line: put it on the mean of its three heights, a little sunk
        const y = (h(a.x, a.z) + h(mid.x, mid.z) + h(b.x, b.z)) / 3;
        const tilt = Math.atan2(h(b.x, b.z) - h(a.x, a.z), r.z1 - r.z0);
        this.dummy.position.set(mid.x, y - 0.04, mid.z);
        this.dummy.rotation.set(-tilt, m.yaw, 0, 'YXZ');
        this.dummy.scale.set(1, 1, (r.z1 - r.z0) / WINDROW_L);
        this.dummy.updateMatrix();
        this.windrow.setMatrixAt(nw, this.dummy.matrix);
        const v = 0.9 + 0.2 * m.tint;
        this.windrow.setColorAt(nw, this.col.setRGB(v, v, v));
        nw++;
      }
      for (const c of cocks) {
        if (nc >= COCK_CAP) break;
        const p = partAt(m, c.x, c.z);
        this.dummy.position.set(p.x, Math.min(h(p.x, p.z), h(p.x + 0.5, p.z), h(p.x - 0.5, p.z), h(p.x, p.z + 0.5), h(p.x, p.z - 0.5)) - 0.05, p.z);
        this.dummy.rotation.set(0, c.x * 3.7 + c.z, 0);
        this.dummy.scale.set(c.s, c.s * (0.9 + 0.2 * m.tint), c.s);
        this.dummy.updateMatrix();
        this.cock.setMatrixAt(nc, this.dummy.matrix);
        this.cock.setColorAt(nc, this.col.setRGB(1, 1, 1));
        nc++;
      }
    }
    rk.forEach((r, i) => {
      let y = Infinity;
      for (const [lx, lz] of [[0, 0], [-1.8, -2.8], [1.8, -2.8], [1.8, 2.8], [-1.8, 2.8]] as const) {
        const p = partAt(r, lx, lz);
        y = Math.min(y, h(p.x, p.z));
      }
      this.dummy.position.set(r.x, y - 0.1, r.z);
      this.dummy.rotation.set(0, r.yaw, 0);
      this.dummy.scale.set(1, 1, 1);
      this.dummy.updateMatrix();
      this.rick.setMatrixAt(i, this.dummy.matrix);
      this.rick.setColorAt(i, this.col.setRGB(1, 1, 1));
    });
    // H3: the racks by the meadows in reach (on the lowest of their ends) and the mowers' tools on each mown edge
    const racks = this.info.racks.filter((r) => Math.hypot(r.x - cam.x, r.z - cam.z) <= reach).slice(0, RACK_CAP);
    this.dummy.rotation.order = 'XYZ';
    racks.forEach((r, i) => {
      const a = partAt(r, 0, -4), b = partAt(r, 0, 4);
      this.dummy.position.set(r.x, Math.min(h(a.x, a.z), h(r.x, r.z), h(b.x, b.z)), r.z);
      this.dummy.rotation.set(0, r.yaw, 0);
      this.dummy.scale.set(1, 1, 1);
      this.dummy.updateMatrix();
      this.rack.setMatrixAt(i, this.dummy.matrix);
      this.rack.setColorAt(i, this.col.setRGB(1, 1, 1));
    });
    const rests = near.slice(0, RACK_CAP).map(mowersRest);
    rests.forEach((t, i) => {
      this.dummy.position.set(t.x, h(t.x, t.z) + 0.03, t.z);
      this.dummy.rotation.set(0, t.yaw + 0.25, 0);
      this.dummy.updateMatrix();
      this.tools.setMatrixAt(i, this.dummy.matrix);
      this.tools.setColorAt(i, this.col.setRGB(1, 1, 1));
    });
    this.rack.count = racks.length;
    this.tools.count = rests.length;
    this.dummy.scale.set(1, 1, 1);
    this.windrow.count = nw;
    this.cock.count = nc;
    this.rick.count = rk.length;
    for (const m of [this.windrow, this.cock, this.rick, this.rack, this.tools]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    this.info.shown = { meadows: near.length, stubbleTris: idx.length / 3, windrows: nw, cocks: nc, ricks: rk.length, racks: racks.length, tools: rests.length };
  }
}
