/**
 * GFX-HOMESTEADS (LIVEOPS; placement in homesteads-model.ts, art in homesteads-art.ts): the worked land just outside
 * each village on v2 worlds — kitchen gardens behind wattle fences and a washing line whose cloth swings in the real
 * wind (taken in when it rains and at night); H2 an orchard (two offset rows of fruit trees, windfalls, a ladder) and a bee
 * yard (skeps on a roofed bench, bees out over the flowers on dry, mild days); H3 dry-stone walls (Ridge, Lakeside) and
 * hawthorn hedgerows (Meadow, Forest) along both verges of the roads leaving the villages. One merged, vertex-coloured, flat-shaded mesh per lot plus a few cloth
 * meshes, drawn only within REACH of the camera. Keeps clear of every other lane's things around a village (stables,
 * pastures, hitching rails, piers, roadside sights, quest sites, region props, the places, the Meadow fields and mill).
 * ?homesteads=0 off.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Game } from '@shared/types.ts';
import { stables } from '@shared/world/stables.ts';
import { rails } from '@shared/world/horse-hitch.ts';
import { fx } from './fx.ts';
import { windU } from './wind.ts';
import { lotArt, wallParts } from './homesteads-art.ts';
import { beeAt, beesOut, clothSwing, homesteadLots, homesteadsOn, laundryOut, wallRuns, type Lot, type WallRun } from './homesteads-model.ts';
import { homeEnv } from './homesteads-env.ts';

/** Drawn within this many metres of the camera. */
export const REACH = 150;

interface LotView {
  lot: Lot;
  group: THREE.Group;
  cloths: { mesh: THREE.Mesh; light: number; phase: number }[];
  /** the bee cloud of a bee yard (local to the lot group) and its hive mouths */
  bees?: { pts: THREE.Points; hives: { x: number; y: number; z: number; yaw: number }[] };
}

/** Bees in the air per hive while they fly. */
export const BEES_PER_HIVE = 8;

export class Homesteads {
  /** For specs (window.__tfHomesteads). */
  readonly info = { lots: [] as Lot[], walls: [] as WallRun[], hidden: false, shown: 0, wallsShown: 0, laundryOut: true, swing: 0, beesFlying: 0 };
  private readonly root = new THREE.Group();
  private readonly mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.92, metalness: 0, side: THREE.DoubleSide });
  private readonly beeMat = new THREE.PointsMaterial({ color: 0x2e2410, size: 0.045, sizeAttenuation: true });
  private readonly clothMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, side: THREE.DoubleSide });
  /** Daylight through the cloth (0 at night). */
  private readonly glow = { value: 0.3 };
  private views: LotView[] = [];
  /** wall / hedge runs: one mesh each, culled by the run's middle */
  private walls: { x: number; z: number; r: number; mesh: THREE.Mesh }[] = [];
  private on: boolean;
  private key = '';

  constructor(scene: THREE.Scene, search: string) {
    this.on = homesteadsOn(search);
    this.root.name = 'tf-homesteads';
    // thin cloth lets the daylight through: its shady side still glows with its own colour (sun-lit sheets on a line)
    this.clothMat.onBeforeCompile = (sh) => {
      sh.uniforms.tfClothGlow = this.glow;
      sh.fragmentShader = 'uniform float tfClothGlow;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * tfClothGlow;');
    };
    if (this.on) {
      scene.add(this.root);
      (window as unknown as { __tfHomesteads?: unknown }).__tfHomesteads = this.info;
    }
  }

  update(game: Game, cam: THREE.Vector3): void {
    if (!this.on) return;
    const st = game.state;
    const out = laundryOut(st.weather, st.timeOfDay);
    const vb = st.villages.reduce((a, v) => a + v.buildings.length, 0);
    const key = `${st.seed}|${st.mapId}|${st.worldV ?? 1}|${vb}|${stables(st).length}|${rails(st).length}|${(st.builds ?? []).length}|${out}`;
    if (key !== this.key) {
      this.key = key;
      this.info.laundryOut = out;
      this.build(game);
    }
    const t = fx.time.value;
    this.glow.value = 0.3 * Math.max(0, Math.min(1, (0.5 - Math.abs(st.timeOfDay - 0.5)) * 6 - 0.6));
    const dirX = windU.dir.value.x, dirZ = windU.dir.value.y;
    const str = windU.str.value * windU.sway.value, gust = windU.gust.value * windU.sway.value;
    const flying = beesOut(st.weather, st.timeOfDay, str + gust * 0.5);
    let shown = 0, beesFlying = 0;
    for (const v of this.views) {
      const vis = !this.info.hidden && Math.hypot(v.lot.x - cam.x, v.lot.z - cam.z) < REACH;
      v.group.visible = vis;
      if (!vis) continue;
      shown++;
      if (v.bees) {
        v.bees.pts.visible = flying;
        if (flying) beesFlying += this.flyBees(v.bees, t);
      }
      if (!v.cloths.length) continue;
      // the wind against the line's normal (local +z)
      const dot = Math.max(-1, Math.min(1, dirX * Math.sin(v.lot.yaw) + dirZ * Math.cos(v.lot.yaw)));
      for (const c of v.cloths) {
        // +rotation.x swings the hem toward −z: a wind along +z needs a negative angle
        c.mesh.rotation.x = -clothSwing(str, gust, Math.acos(dot), t, c.phase, c.light);
        this.info.swing = Math.max(Math.abs(c.mesh.rotation.x), this.info.swing * 0.995);
      }
    }
    this.info.shown = shown;
    this.info.beesFlying = beesFlying;
    let ws = 0;
    for (const w of this.walls) {
      w.mesh.visible = !this.info.hidden && Math.hypot(w.x - cam.x, w.z - cam.z) < REACH + w.r;
      if (w.mesh.visible) ws++;
    }
    this.info.wallsShown = ws;
  }

  private flyBees(b: NonNullable<LotView['bees']>, t: number): number {
    const pos = b.pts.geometry.attributes.position as THREE.BufferAttribute;
    let n = 0;
    b.hives.forEach((h, k) => {
      const c = Math.cos(h.yaw), s = Math.sin(h.yaw);
      for (let i = 0; i < BEES_PER_HIVE; i++, n++) {
        const q = beeAt(k * BEES_PER_HIVE + i, t, 2.4);
        // the loops lean out in front of the hive (+z of the lot): forage is on that side
        const lx = q.x, lz = Math.abs(q.z) + 0.15;
        pos.setXYZ(n, h.x + lx * c + lz * s, h.y + q.y - 0.3, h.z - lx * s + lz * c);
      }
    });
    pos.needsUpdate = true;
    return n;
  }

  private build(game: Game): void {
    for (const v of this.views) {
      v.group.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
      v.group.removeFromParent();
    }
    this.views = [];
    this.info.lots = [];
    for (const w of this.walls) { w.mesh.geometry.dispose(); w.mesh.removeFromParent(); }
    this.walls = [];
    this.info.walls = [];
    const st = game.state;
    if (st.worldV !== 2) return;
    const env = homeEnv(st);
    if (!env) return;
    this.info.lots = homesteadLots(env, st.seed);
    const g = (x: number, z: number) => game.heightAt(x, z);
    for (const lot of this.info.lots) {
      const art = lotArt(lot.kind, lot.w, lot.d, lot.id, { warm: st.mapId === 'florida', laundryOut: this.info.laundryOut });
      const cy = Math.cos(lot.yaw), sy = Math.sin(lot.yaw);
      const base = g(lot.x, lot.z);
      const group = new THREE.Group();
      group.name = `tf-lot-${lot.id}`;
      group.position.set(lot.x, base, lot.z);
      const geos: THREE.BufferGeometry[] = [];
      for (const p of art.parts) {
        const wx = lot.x + p.x * cy + p.z * sy, wz = lot.z - p.x * sy + p.z * cy;
        const m = new THREE.Matrix4().makeRotationY(lot.yaw).setPosition(wx - lot.x, g(wx, wz) - 0.03 - base, wz - lot.z);
        geos.push(p.g.applyMatrix4(m));
      }
      const merged = geos.length ? mergeGeometries(geos, false) : null;
      for (const q of geos) q.dispose();
      if (merged) {
        merged.computeBoundingSphere();
        const mesh = new THREE.Mesh(merged, this.mat);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.raycast = () => undefined;
        group.add(mesh);
      }
      const view: LotView = { lot, group, cloths: [] };
      art.cloths.forEach((c, i) => {
        const wx = lot.x + c.x * cy + c.z * sy, wz = lot.z - c.x * sy + c.z * cy;
        const mesh = new THREE.Mesh(c.g, this.clothMat);
        // the line height is over the ground between the posts (their feet are on the ground at ±x)
        mesh.position.set(wx - lot.x, g(wx, wz) - 0.03 - base + c.y, wz - lot.z);
        mesh.rotation.order = 'YXZ';
        mesh.rotation.y = lot.yaw;
        mesh.castShadow = true;
        mesh.raycast = () => undefined;
        group.add(mesh);
        view.cloths.push({ mesh, light: c.light, phase: i * 1.7 + lot.x * 0.13 });
      });
      if (art.hives?.length) {
        const hives = art.hives.map((h) => {
          const wx = lot.x + h.x * cy + h.z * sy, wz = lot.z - h.x * sy + h.z * cy;
          return { x: wx - lot.x, y: g(wx, wz) - base + h.y, z: wz - lot.z, yaw: lot.yaw };
        });
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(hives.length * BEES_PER_HIVE * 3), 3).setUsage(THREE.DynamicDrawUsage));
        const pts = new THREE.Points(geo, this.beeMat);
        pts.frustumCulled = false;
        pts.raycast = () => undefined;
        pts.visible = false;
        group.add(pts);
        view.bees = { pts, hives };
      }
      this.root.add(group);
      this.views.push(view);
    }
    // H3: dry-stone walls and hedgerows along the roads leaving the villages
    this.info.walls = wallRuns(env, env.roads ?? [], this.info.lots);
    for (const run of this.info.walls) {
      const o = run.pts[0]!;
      const base = g(o.x, o.z);
      const geos = wallParts(run.kind, run.pts.map((p) => ({ x: p.x - o.x, z: p.z - o.z })), run.id).map((p) =>
        p.g.translate(p.x, g(o.x + p.x, o.z + p.z) - 0.04 - base, p.z));
      const merged = geos.length ? mergeGeometries(geos, false) : null;
      for (const q of geos) q.dispose();
      if (!merged) continue;
      merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, this.mat);
      mesh.name = `tf-wall-${run.id}`;
      mesh.position.set(o.x, base, o.z);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.raycast = () => undefined;
      this.root.add(mesh);
      const mid = run.pts[Math.floor(run.pts.length / 2)]!;
      this.walls.push({ x: mid.x, z: mid.z, r: run.pts.length * 0.5, mesh });
    }
  }
}
