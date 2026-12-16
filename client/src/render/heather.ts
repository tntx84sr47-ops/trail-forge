/**
 * GFX-HEATHER (LIVEOPS; placement in heather-model.ts / heather-env.ts, art in heather-art.ts): the heather moor of v2
 * Moontrail worlds — ling cushions in a patchy mosaic on the open high ground (purple where it flowers, old brown-green
 * where it does not) and bilberry where the moor meets the wood. Three InstancedMeshes (3 draws), filled from a
 * deterministic cell grid round the camera within MOOR.reach[quality] m and refilled after the camera has moved a few
 * metres; cells are computed once and cached. Clumps keep off the standing trees. Off on Low graphics and battery
 * saver. ?heather=0 off. QA: window.__tfHeather.
 * H2 the muirburn mosaic: strips of moor burnt in different years (heather-model BURN) — fresh ones are black ground
 * streaked with ash (one draped mesh per strip in reach) with charred stems standing in it (a 4th InstancedMesh); in
 * young ones the ling is low and green, in building ones shorter and just flowering.
 */
import * as THREE from 'three';
import type { Game } from '@shared/types.ts';
import { burnt, cellClumps, charOf, heatherOn, keptAt, MOOR, moorAt, moorCellsAround, mosaic, stripIn, stripsAround, type BurnStrip, type MoorClump, type MoorEnv } from './heather-model.ts';
import { moorEnv } from './heather-env.ts';
import { bilberryGeometry, burntGroundGeometry, charGeometry, heatherBloomGeometry, heatherOldGeometry } from './heather-art.ts';
import { TreeIndex } from './windthrow-model.ts';

type Variant = 'bloom' | 'old' | 'bilberry' | 'char';
const VARIANTS: readonly Variant[] = ['bloom', 'old', 'bilberry', 'char'];
const CAP: Record<Variant, number> = { bloom: 3200, old: 2000, bilberry: 700, char: 1400 };
/** H2: burnt ground meshes kept built (the nearest strips). */
const ASH_MAX = 24;
const MOVE_M = 5;
const CACHE_MAX = 5000;
/** Bloom over this reads as a flowering cushion. */
const BLOOM = 0.45;

export class Heather {
  readonly info = {
    on: true, reach: 0, hidden: false, refills: 0, trees: 0,
    shown: { bloom: 0, old: 0, bilberry: 0, char: 0 } as Record<Variant, number>,
    /** H2: the burn strips round the camera, and how many burnt grounds are drawn */
    strips: [] as BurnStrip[],
    ash: 0,
    /** For specs: the open moor nearest (x, z) within r m, on a 10 m grid, where the heather mosaic is thickest. */
    find: (x: number, z: number, r: number): { x: number; z: number; y: number } | null => {
      const env = this.env;
      if (!env) return null;
      let best: { x: number; z: number; y: number; s: number } | null = null;
      for (let gx = x - r; gx <= x + r; gx += 10) for (let gz = z - r; gz <= z + r; gz += 10) {
        const m = moorAt(env, gx, gz);
        if (m < 1) continue;
        const s = mosaic(this.seed, gx, gz) - Math.hypot(gx - x, gz - z) / (r * 8);
        if (!best || s > best.s) best = { x: gx, z: gz, y: env.height(gx, gz), s };
      }
      return best && { x: best.x, z: best.z, y: best.y };
    },
    /** H2, for specs: the burn strips round (x, z). */
    burns: (x: number, z: number, r: number): BurnStrip[] => (this.env ? stripsAround(this.env, this.seed, x, z, r) : []),
    /** For specs: the clumps within r m of (x, z) (from the cells, before the trees' filter). */
    near: (x: number, z: number, r: number): MoorClump[] => {
      if (!this.env) return [];
      return moorCellsAround(x, z, r).flatMap(([cx, cz]) => this.clumps(cx, cz)).filter((c) => Math.hypot(c.x - x, c.z - z) <= r);
    },
  };
  private readonly root = new THREE.Group();
  private readonly meshes = new Map<Variant, THREE.InstancedMesh>();
  private readonly cells = new Map<string, MoorClump[]>();
  private env: MoorEnv | null = null;
  private seed = 0;
  private key = '';
  private last = { x: Infinity, z: Infinity, reach: -1 };
  private trees: TreeIndex | null = null;
  private treeSrc: { mesh: THREE.InstancedMesh | null; count: number } = { mesh: null, count: -1 };
  private readonly dummy = new THREE.Object3D();
  private readonly col = new THREE.Color();
  private readonly ashMat = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
  private readonly ash = new Map<number, THREE.Mesh>();

  private readonly scene: THREE.Scene;

  constructor(scene: THREE.Scene, search: string) {
    this.scene = scene;
    this.info.on = heatherOn(search);
    this.root.name = 'tf-heather';
    if (!this.info.on) return;
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, side: THREE.DoubleSide });
    const geo: Record<Variant, () => THREE.BufferGeometry> = { bloom: heatherBloomGeometry, old: heatherOldGeometry, bilberry: bilberryGeometry, char: charGeometry };
    for (const v of VARIANTS) {
      const m = new THREE.InstancedMesh(geo[v](), mat, CAP[v]);
      m.name = `tf-heather-${v}`;
      m.count = 0;
      m.frustumCulled = false;
      m.castShadow = false;
      m.receiveShadow = true;
      m.raycast = () => undefined;
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(CAP[v] * 3).fill(1), 3);
      this.meshes.set(v, m);
      this.root.add(m);
    }
    scene.add(this.root);
    (window as unknown as { __tfHeather?: unknown }).__tfHeather = this.info;
  }

  update(game: Game, cam: THREE.Vector3): void {
    if (!this.info.on) return;
    const st = game.state;
    const key = `${st.seed}|${st.mapId}|${st.worldV ?? 1}|${st.villages.length}|${(st.resources ?? []).length}`;
    if (key !== this.key) {
      this.key = key;
      this.seed = st.seed;
      this.env = moorEnv(st);
      this.cells.clear();
      for (const m of this.ash.values()) { m.geometry.dispose(); this.root.remove(m); }
      this.ash.clear();
      this.last.reach = -1;
    }
    this.syncTrees();
    const reach = this.env && !st.batterySaver && !this.info.hidden ? MOOR.reach[st.quality] ?? 0 : 0;
    this.root.visible = reach > 0;
    this.info.reach = reach;
    if (!reach || !this.env) return;
    if (reach === this.last.reach && Math.hypot(cam.x - this.last.x, cam.z - this.last.z) < MOVE_M) return;
    this.last = { x: cam.x, z: cam.z, reach };
    this.refill(game, cam, reach, MOOR.share[st.quality] ?? 1);
  }

  private clumps(cx: number, cz: number): MoorClump[] {
    const k = `${cx},${cz}`;
    let c = this.cells.get(k);
    if (!c) {
      if (this.cells.size > CACHE_MAX) this.cells.clear();
      c = cellClumps(this.env!, this.seed, cx, cz);
      this.cells.set(k, c);
    }
    return c;
  }

  private refill(game: Game, cam: THREE.Vector3, reach: number, share: number): void {
    this.info.refills++;
    const C = MOOR.cell;
    const cells = moorCellsAround(cam.x, cam.z, reach).sort((a, b) =>
      Math.hypot((a[0] + 0.5) * C - cam.x, (a[1] + 0.5) * C - cam.z) - Math.hypot((b[0] + 0.5) * C - cam.x, (b[1] + 0.5) * C - cam.z));
    const count: Record<Variant, number> = { bloom: 0, old: 0, bilberry: 0, char: 0 };
    const strips = stripsAround(this.env!, this.seed, cam.x, cam.z, reach + 30);
    this.info.strips = strips;
    for (const [cx, cz] of cells) {
      for (const c0 of this.clumps(cx, cz)) {
        if (Math.hypot(c0.x - cam.x, c0.z - cam.z) > reach || !keptAt(c0, share)) continue;
        const c = burnt(c0, strips);
        if (!c) continue;
        if (this.trees && this.trees.near(c.x, c.z, 0.9 * c.s).length) continue;
        const v: Variant = c.kind === 'bilberry' ? 'bilberry' : c.bloom > BLOOM ? 'bloom' : 'old';
        // young regrowth: the fresh shoots are bright green under the old wood's brown
        const young = c.age === 'young';
        const i = count[v];
        if (i >= CAP[v]) continue;
        this.dummy.position.set(c.x, game.heightAt(c.x, c.z), c.z);
        this.dummy.rotation.set(0, c.yaw, 0);
        // wider than tall: cushions hug the ground on the exposed moor
        this.dummy.scale.set(c.s, c.s * (0.8 + 0.4 * c.tint), c.s);
        this.dummy.updateMatrix();
        const m = this.meshes.get(v)!;
        m.setMatrixAt(i, this.dummy.matrix);
        const k = 0.85 + 0.3 * c.tint;
        // bilberry turns red-tinged on the exposed tops; flowering ling a touch brighter where in full bloom
        if (v === 'bilberry') this.col.setRGB(k * (1 + 0.9 * c.bloom), k * (1 - 0.35 * c.bloom), k * (1 - 0.2 * c.bloom));
        else if (v === 'bloom') this.col.setScalar(k * (0.9 + 0.2 * c.bloom));
        else if (young) this.col.setRGB(k * 0.8, k * 1.9, k * 0.55);
        else this.col.setScalar(k);
        m.setColorAt(i, this.col);
        count[v] = i + 1;
      }
    }
    count.char = this.burns(game, cam, reach, share, strips);
    for (const v of VARIANTS) {
      const m = this.meshes.get(v)!;
      m.count = count[v];
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    this.info.shown = count;
  }

  /** H2: the fresh strips in reach: their burnt ground (built once, kept for the nearest) and their charred stems. */
  private burns(game: Game, cam: THREE.Vector3, reach: number, share: number, strips: readonly BurnStrip[]): number {
    const h = (x: number, z: number) => game.heightAt(x, z);
    const fresh = strips.filter((s) => s.age === 'fresh' && Math.hypot(s.x - cam.x, s.z - cam.z) <= reach + s.len / 2);
    const want = new Set(fresh.map((s) => s.seed));
    for (const [k, m] of this.ash) m.visible = want.has(k);
    if (this.ash.size > ASH_MAX) {
      for (const [k, m] of this.ash) if (!want.has(k)) { m.geometry.dispose(); this.root.remove(m); this.ash.delete(k); }
    }
    const env = this.env!, char = this.meshes.get('char')!;
    let n = 0;
    for (const s of fresh) {
      if (!this.ash.has(s.seed)) {
        const m = new THREE.Mesh(burntGroundGeometry(s, (x, z) => stripIn(s, x, z), h), this.ashMat);
        m.name = 'tf-heather-burnt';
        m.renderOrder = -1;
        m.receiveShadow = true;
        m.raycast = () => undefined;
        this.ash.set(s.seed, m);
        this.root.add(m);
      }
      for (const p of charOf(env, s)) {
        if (n >= CAP.char || Math.hypot(p.x - cam.x, p.z - cam.z) > reach || ((p.s * 7919.13) % 1) > share) continue;
        if (this.trees && this.trees.near(p.x, p.z, 0.5).length) continue;
        this.dummy.position.set(p.x, h(p.x, p.z), p.z);
        this.dummy.rotation.set(0, p.yaw, 0);
        this.dummy.scale.setScalar(p.s);
        this.dummy.updateMatrix();
        char.setMatrixAt(n, this.dummy.matrix);
        char.setColorAt(n, this.col.setScalar(0.8 + 0.4 * ((p.s * 3.7) % 1)));
        n++;
      }
    }
    this.info.ash = fresh.length;
    return n;
  }

  /** The standing trees (the forest's tree colliders): no cushion through a trunk. */
  private syncTrees(): void {
    const m = this.scene.getObjectByName('tree-colliders') as THREE.InstancedMesh | undefined;
    if (!m || (m === this.treeSrc.mesh && m.count === this.treeSrc.count)) return;
    this.treeSrc = { mesh: m, count: m.count };
    const pts: { x: number; z: number }[] = [];
    const e = m.instanceMatrix.array;
    for (let i = 0; i < m.count; i++) pts.push({ x: e[i * 16 + 12]!, z: e[i * 16 + 14]! });
    this.trees = new TreeIndex(pts);
    this.info.trees = pts.length;
    this.last.reach = -1;
  }
}
