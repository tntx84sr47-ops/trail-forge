/**
 * GFX-WILDSIGNS (LIVEOPS; placement in wildsigns-model.ts / wildsigns-env.ts, art in wildsigns-art.ts): the traces
 * animals leave in the v2 Moontrail world. S1: beaver works on the calm streams (the quiet brook, the lake outflow):
 * a dam of peeled sticks and mud across the channel, bowed upstream; the lodge on the bank above it; gnawed pointed
 * stumps with chips round them; one felled trunk lying from the bank into the pond. Each site is a group (dam, lodge,
 * log: 3 draws) shown within WILD reach of the camera; the stumps of all sites are one InstancedMesh. None on Low or
 * battery saver; ?wildsigns=0 off. S2: lines of molehills along mole tunnels in the open grass and wood-ant hills on
 * the floor of the pine woods, from a cell grid round the camera (2 instanced draws). S3: game trails worn from the
 * woods' edge down to the water, one draped strip mesh for the world, faded out toward its reach (1 draw).
 */
import * as THREE from 'three';
import type { Game } from '@shared/types.ts';
import { BEAVER, MOUNDS, TRAILS, beaverSites, cellMounds, gameTrails, moundCellsAround, wildsignsOn, type BeaverSite, type Mound, type Trail, type WildEnv } from './wildsigns-model.ts';
import { wildEnv } from './wildsigns-env.ts';
import { antHillGeometry, damGeometry, lodgeGeometry, logGeometry, moleHillGeometry, stumpGeometry } from './wildsigns-art.ts';
import { v1TreesVersion } from './world2/v1-countryside-env.ts'; // ==== WORLD ==== W122 V1-COUNTRYSIDE

const STUMP_CAP = 40;
/** S2: mounds drawn at most, per kind; refill after this many metres; cells cached. */
const MOUND_CAP = { mole: 700, ant: 60 } as const;
const MOVE_M = 6;
const CACHE_MAX = 3000;

export class WildSigns {
  /** For specs (window.__tfWildSigns). */
  readonly info = {
    on: true, reach: 0, moundReach: 0, trailReach: 0, hidden: false, beavers: [] as BeaverSite[], trails: [] as Trail[], shown: { beaver: 0, stump: 0, mole: 0, ant: 0 },
    /** For specs: the mounds within `r` m of (x, z). */
    near: (x: number, z: number, r: number): Mound[] => {
      if (!this.env) return [];
      const out: Mound[] = [];
      for (const [cx, cz] of moundCellsAround(x, z, r)) for (const m of this.cell(cx, cz)) if (Math.hypot(m.x - x, m.z - z) <= r) out.push(m);
      return out;
    },
  };
  private env: WildEnv | null = null;
  private seed = 0;
  private readonly cells = new Map<string, Mound[]>();
  private moles: THREE.InstancedMesh | null = null;
  private ants: THREE.InstancedMesh | null = null;
  private last = { x: Infinity, z: Infinity, reach: -1 };
  private trailMesh: THREE.Mesh | null = null;
  private readonly trailFade = { value: new THREE.Vector4(0, 0, 0, 180) };
  private readonly trailMat = (() => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTfTrail = this.trailFade;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vTfTw;').replace('#include <project_vertex>', '#include <project_vertex>\nvTfTw = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      // thin lines alias in the distance: fade out toward the reach
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTfTw;\nuniform vec4 uTfTrail;').replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a *= 1.0 - smoothstep(uTfTrail.w * 0.65, uTfTrail.w, distance(vTfTw.xz, uTfTrail.xz));');
    };
    return m;
  })();
  private readonly root = new THREE.Group();
  private readonly mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.92, metalness: 0 });
  private readonly wet = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.55, metalness: 0 });
  private sites: THREE.Group[] = [];
  private stumps: THREE.InstancedMesh | null = null;
  private key = '';
  private readonly lodgeGeo = lodgeGeometry();
  private readonly logGeo = logGeometry();

  constructor(scene: THREE.Scene, search: string) {
    this.info.on = wildsignsOn(search);
    this.root.name = 'tf-wildsigns';
    if (!this.info.on) return;
    this.stumps = new THREE.InstancedMesh(stumpGeometry(), this.mat, STUMP_CAP);
    this.stumps.count = 0;
    this.stumps.frustumCulled = false;
    this.stumps.castShadow = true;
    this.stumps.receiveShadow = true;
    this.stumps.raycast = () => undefined;
    this.root.add(this.stumps);
    this.moles = new THREE.InstancedMesh(moleHillGeometry(), this.mat, MOUND_CAP.mole);
    this.ants = new THREE.InstancedMesh(antHillGeometry(), this.mat, MOUND_CAP.ant);
    for (const m of [this.moles, this.ants]) {
      m.count = 0;
      m.frustumCulled = false;
      m.castShadow = false;
      m.receiveShadow = true;
      m.raycast = () => undefined;
      this.root.add(m);
    }
    this.moles.name = 'tf-wild-molehills';
    this.ants.name = 'tf-wild-anthills';
    scene.add(this.root);
    (window as unknown as { __tfWildSigns?: unknown }).__tfWildSigns = this.info;
  }

  update(game: Game, cam: THREE.Vector3): void {
    if (!this.info.on || !this.stumps) return;
    const st = game.state;
    const key = `${st.seed}|${st.mapId}|${st.worldV ?? 1}|${(st.builds ?? []).length}|${st.worldV === 2 ? '' : v1TreesVersion()}`; // ==== WORLD ==== W122: + the v1 trees once placed
    if (key !== this.key) {
      this.key = key;
      this.rebuild(game);
    }
    const reach = this.info.beavers.length && !st.batterySaver && !this.info.hidden ? BEAVER.reach[st.quality] ?? 0 : 0;
    this.info.reach = reach;
    let shown = 0;
    this.sites.forEach((g, i) => {
      const b = this.info.beavers[i]!;
      g.visible = reach > 0 && Math.hypot(b.x - cam.x, b.z - cam.z) < reach;
      if (g.visible) shown++;
    });
    this.info.shown.beaver = shown;
    this.stumps.visible = shown > 0;
    // S3: the trails, faded toward their reach
    const tr = this.trailMesh && !st.batterySaver && !this.info.hidden ? TRAILS.reach[st.quality] ?? 0 : 0;
    this.info.trailReach = tr;
    if (this.trailMesh) this.trailMesh.visible = tr > 0;
    this.trailFade.value.set(cam.x, cam.y, cam.z, tr || 1);
    // S2: the mounds round the camera
    const mr = reach || (this.env && !st.batterySaver && !this.info.hidden) ? MOUNDS.reach[st.quality] ?? 0 : 0;
    this.info.moundReach = mr;
    this.moles!.visible = this.ants!.visible = mr > 0;
    this.root.visible = reach > 0 || mr > 0 || tr > 0;
    if (!mr || !this.env) return;
    if (mr === this.last.reach && Math.hypot(cam.x - this.last.x, cam.z - this.last.z) < MOVE_M) return;
    this.last = { x: cam.x, z: cam.z, reach: mr };
    this.refill(game, cam, mr);
  }

  private cell(cx: number, cz: number): Mound[] {
    const k = `${cx},${cz}`;
    let it = this.cells.get(k);
    if (!it) {
      if (this.cells.size > CACHE_MAX) this.cells.clear();
      it = cellMounds(this.env!, this.seed, cx, cz);
      this.cells.set(k, it);
    }
    return it;
  }

  private refill(game: Game, cam: THREE.Vector3, reach: number): void {
    const n = { mole: 0, ant: 0 };
    const dummy = new THREE.Object3D();
    for (const [cx, cz] of moundCellsAround(cam.x, cam.z, reach)) {
      for (const m of this.cell(cx, cz)) {
        if (n[m.kind] >= MOUND_CAP[m.kind] || Math.hypot(m.x - cam.x, m.z - cam.z) > reach) continue;
        dummy.position.set(m.x, game.heightAt(m.x, m.z), m.z);
        dummy.rotation.set(0, m.yaw, 0);
        dummy.scale.setScalar(m.r);
        dummy.updateMatrix();
        (m.kind === 'mole' ? this.moles! : this.ants!).setMatrixAt(n[m.kind]++, dummy.matrix);
      }
    }
    for (const [k, mesh] of [['mole', this.moles!], ['ant', this.ants!]] as const) {
      mesh.count = n[k];
      mesh.instanceMatrix.needsUpdate = true;
    }
    this.info.shown.mole = n.mole;
    this.info.shown.ant = n.ant;
  }

  private rebuild(game: Game): void {
    for (const g of this.sites) {
      this.root.remove(g);
      g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.geometry !== this.lodgeGeo && m.geometry !== this.logGeo) m.geometry.dispose(); });
    }
    this.sites = [];
    const env = wildEnv(game.state);
    this.env = env;
    this.seed = game.state.seed;
    this.cells.clear();
    this.last.reach = -1;
    this.info.beavers = env ? beaverSites(env) : [];
    // S3: the trails, one draped mesh for the world
    if (this.trailMesh) { this.root.remove(this.trailMesh); this.trailMesh.geometry.dispose(); this.trailMesh = null; }
    this.info.trails = env ? gameTrails(env, game.state.seed) : [];
    if (this.info.trails.length) {
      this.trailMesh = new THREE.Mesh(trailGeometry(this.info.trails, (x, z) => game.heightAt(x, z)), this.trailMat);
      this.trailMesh.name = 'tf-wild-trails';
      this.trailMesh.receiveShadow = true;
      this.trailMesh.renderOrder = -1;
      this.trailMesh.raycast = () => undefined;
      this.root.add(this.trailMesh);
    }
    const h = (x: number, z: number) => game.heightAt(x, z);
    const dummy = new THREE.Object3D();
    let n = 0;
    for (const b of this.info.beavers) {
      const g = new THREE.Group();
      g.name = `tf-beaver-${b.river}`;
      const dam = new THREE.Mesh(damGeometry(b.width), this.wet);
      dam.position.set(b.x, b.surface, b.z);
      dam.rotation.y = b.flow;
      const lodge = new THREE.Mesh(this.lodgeGeo, this.wet);
      lodge.position.set(b.lodge.x, b.lodge.surface, b.lodge.z);
      lodge.scale.set(b.lodge.r, b.lodge.r * 0.62, b.lodge.r);
      lodge.rotation.y = b.flow;
      const log = new THREE.Mesh(this.logGeo, this.mat);
      const by = h(b.log.x, b.log.z) + 0.1;
      log.position.set(b.log.x, by, b.log.z);
      log.rotation.order = 'YXZ';
      log.rotation.set(Math.atan2(Math.max(0, by - (b.surface - 0.05)), b.log.len), b.log.yaw, 0);
      log.scale.set(1.2, 1.2, b.log.len);
      for (const m of [dam, lodge, log]) {
        m.castShadow = true;
        m.receiveShadow = true;
        m.raycast = () => undefined;
        g.add(m);
      }
      g.visible = false;
      this.sites.push(g);
      this.root.add(g);
      for (const s of b.stumps) {
        if (n >= STUMP_CAP) break;
        dummy.position.set(s.x, h(s.x, s.z) - 0.05, s.z);
        dummy.rotation.set(0, s.yaw, 0);
        dummy.scale.setScalar(s.r);
        dummy.updateMatrix();
        this.stumps!.setMatrixAt(n++, dummy.matrix);
      }
    }
    this.stumps!.count = n;
    this.stumps!.instanceMatrix.needsUpdate = true;
    this.info.shown.stump = n;
  }
}

/** S3: every trail as a draped strip (3 vertices across: edge, centre, edge), worn earth fading to the grass at its sides. */
function trailGeometry(trails: readonly Trail[], h: (x: number, z: number) => number): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const earth = new THREE.Color(0x6a5238), dark = new THREE.Color(0x574330), c = new THREE.Color();
  for (const t of trails) {
    const p = t.pts;
    let prev = -1; // the index of the previous centre vertex in this run
    for (let i = 0; i < p.length; i++) {
      if (!p[i]!.on) { prev = -1; continue; }
      const a = p[Math.max(0, i - 1)]!, b = p[Math.min(p.length - 1, i + 1)]!;
      const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
      const nx = -dz / l, nz = dx / l;
      const w = (TRAILS.width / 2) * (0.8 + 0.4 * Math.abs(Math.sin(i * 0.7 + p.length)));
      // it starts faint at the wood's edge and is worn deepest near the water
      const k = Math.min(1, i / 6) * (0.65 + 0.3 * (i / p.length));
      c.copy(i % 3 ? earth : dark);
      const base = pos.length / 3;
      for (const [o, al] of [[-1.6, 0], [0, k], [1.6, 0]] as const) {
        const x = p[i]!.x + nx * w * o, z = p[i]!.z + nz * w * o;
        pos.push(x, h(x, z) + 0.05, z);
        col.push(c.r, c.g, c.b, al);
      }
      if (prev >= 0) idx.push(prev, prev + 1, base, prev + 1, base + 1, base, prev + 1, prev + 2, base + 1, prev + 2, base + 2, base + 1); // counter-clockwise from above: normals up
      prev = base;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}
