/**
 * GFX-HOMESTEADS (LIVEOPS; placement in homesteads-model.ts, art in homesteads-art.ts): the worked land just outside
 * each village on v2 worlds — kitchen gardens behind wattle fences and a washing line whose cloth swings in the real
 * wind (taken in when it rains and at night). One merged, vertex-coloured, flat-shaded mesh per lot plus a few cloth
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
import { lotArt } from './homesteads-art.ts';
import { clothSwing, homesteadLots, homesteadsOn, laundryOut, type Lot } from './homesteads-model.ts';
import { homeEnv } from './homesteads-env.ts';

/** Drawn within this many metres of the camera. */
export const REACH = 150;

interface LotView {
  lot: Lot;
  group: THREE.Group;
  cloths: { mesh: THREE.Mesh; light: number; phase: number }[];
}

export class Homesteads {
  /** For specs (window.__tfHomesteads). */
  readonly info = { lots: [] as Lot[], hidden: false, shown: 0, laundryOut: true, swing: 0 };
  private readonly root = new THREE.Group();
  private readonly mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.92, metalness: 0, side: THREE.DoubleSide });
  private readonly clothMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, side: THREE.DoubleSide });
  /** Daylight through the cloth (0 at night). */
  private readonly glow = { value: 0.3 };
  private views: LotView[] = [];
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
    let shown = 0;
    for (const v of this.views) {
      const vis = !this.info.hidden && Math.hypot(v.lot.x - cam.x, v.lot.z - cam.z) < REACH;
      v.group.visible = vis;
      if (!vis) continue;
      shown++;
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
  }

  private build(game: Game): void {
    for (const v of this.views) {
      v.group.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
      v.group.removeFromParent();
    }
    this.views = [];
    this.info.lots = [];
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
      this.root.add(group);
      this.views.push(view);
    }
  }
}
