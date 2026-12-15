/**
 * GFX-HILLSIDE (LIVEOPS; placement in hillside-model.ts, the ground rules are GFX-CRAGS' (hillside-env.ts)): marks of
 * real hill grassland on v2 Moontrail worlds. H1: terracettes, bands of narrow worn tracks along the contour of the open
 * grassy slopes, one above the other (a pale tread with the dark shadow of its little riser below it), and slips, ovals
 * of bare earth under a raw dark scarp. All draped on the ground in one mesh for the world, faded out toward
 * HILL.reach[quality] (thin lines alias far away): 1 draw. None on Low or battery saver; ?hillside=0 off.
 */
import * as THREE from 'three';
import type { Game } from '@shared/types.ts';
import { HILL, hillMarks, hillsideOn, type Band, type Slip } from './hillside-model.ts';
import { hillEnv } from './hillside-env.ts';
import { slopeAt } from './crags-model.ts';

const rnd = (i: number): number => {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** The draped mesh of every band and slip (world coordinates, vertex colours with alpha). */
export function hillGeometry(bands: readonly Band[], slips: readonly Slip[], h: (x: number, z: number) => number): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const env = { height: h };
  const tread = [0.5, 0.46, 0.28], riser = [0.14, 0.15, 0.07];
  bands.forEach((b, bi) => {
    b.tracks.forEach((t, ti) => {
      let prev = -1;
      t.pts.forEach((p, i) => {
        const g = slopeAt(env as never, p.x, p.z);
        // fade in and out at the track's ends
        const end = Math.min(1, i / 3, (t.pts.length - 1 - i) / 3);
        const k = 0.75 + 0.5 * rnd(bi * 131 + ti * 17 + i);
        const w = HILL.width * (0.8 + 0.4 * rnd(bi * 7 + ti * 3 + i * 11));
        const base = pos.length / 3;
        // across the track, uphill (−) to downhill (+): grass, the worn tread, its riser's shadow, grass
        for (const [o, c, a] of [[-1.1, tread, 0], [0, tread, 0.55], [0.75, riser, 0.78], [1.5, riser, 0]] as const) {
          const x = p.x + g.dx * w * o, z = p.z + g.dz * w * o;
          pos.push(x, h(x, z) + 0.045, z);
          col.push(c[0]! * k, c[1]! * k, c[2]! * k, a * end);
        }
        if (prev >= 0) for (let q = 0; q < 3; q++) idx.push(prev + q, base + q, prev + q + 1, prev + q + 1, base + q, base + q + 1);
        prev = base;
      });
    });
  });
  // slips: a grid draped down the slope, bare earth in the middle, a dark raw scarp along its top edge, grass round it
  const soil = [0.34, 0.24, 0.14], scarp = [0.17, 0.12, 0.07];
  slips.forEach((s, si) => {
    const NU = 6, NV = 8;
    const dx = Math.sin(s.yaw), dz = Math.cos(s.yaw), px = dz, pz = -dx;
    const base = pos.length / 3;
    for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
      const u = (i / NU) * 2 - 1, v = j / NV; // v 0 at the scarp (top) .. 1 at the toe
      // a teardrop: narrow at the scarp, widest two thirds down
      const halfW = s.wide / 2 * (0.55 + 0.45 * Math.sin(Math.min(1, v * 1.4) * Math.PI * 0.5));
      const x = s.x + dx * (v - 0.25) * s.len + px * u * halfW * 1.25, z = s.z + dz * (v - 0.25) * s.len + pz * u * halfW * 1.25;
      const rim = Math.max(Math.abs(u), Math.abs(v * 2 - 1));
      const ragged = 0.85 + 0.2 * rnd(si * 97 + i * 13 + j * 7);
      const a = Math.max(0, Math.min(1, (1 - rim) * 3 * ragged));
      const c = v < 0.26 ? scarp : soil;
      const k = 0.85 + 0.3 * rnd(si * 31 + i + j * 9) * (0.6 + 0.4 * s.tint);
      pos.push(x, h(x, z) + 0.05 + (v < 0.12 ? 0.02 : 0), z);
      col.push(c[0]! * k, c[1]! * k, c[2]! * k, a * 0.92);
    }
    for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) {
      const a = base + j * (NU + 1) + i, b = a + 1, c = a + NU + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

export class Hillside {
  /** For specs (window.__tfHillside). */
  readonly info = { on: true, reach: 0, hidden: false, bands: [] as Band[], slips: [] as Slip[] };
  private readonly root = new THREE.Group();
  private mesh: THREE.Mesh | null = null;
  private readonly fade = { value: new THREE.Vector4(0, 0, 0, 1) };
  private readonly mat: THREE.MeshStandardMaterial;
  private key = '';

  constructor(scene: THREE.Scene, search: string) {
    this.info.on = hillsideOn(search);
    this.root.name = 'tf-hillside';
    this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 1, metalness: 0, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    this.mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTfHill = this.fade;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vTfHw;').replace('#include <project_vertex>', '#include <project_vertex>\nvTfHw = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTfHw;\nuniform vec4 uTfHill;').replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a *= 1.0 - smoothstep(uTfHill.w * 0.6, uTfHill.w, distance(vTfHw.xz, uTfHill.xz));');
    };
    this.mat.customProgramCacheKey = () => 'tf-hillside';
    if (!this.info.on) return;
    scene.add(this.root);
    (window as unknown as { __tfHillside?: unknown }).__tfHillside = this.info;
  }

  update(game: Game, cam: THREE.Vector3): void {
    if (!this.info.on) return;
    const st = game.state;
    const key = `${st.seed}|${st.mapId}|${st.worldV ?? 1}`;
    if (key !== this.key) {
      this.key = key;
      const env = hillEnv(st);
      const m = env ? hillMarks(env, st.seed) : { bands: [], slips: [] };
      this.info.bands = m.bands;
      this.info.slips = m.slips;
      if (this.mesh) { this.root.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh = null; }
      if (m.bands.length || m.slips.length) {
        this.mesh = new THREE.Mesh(hillGeometry(m.bands, m.slips, (x, z) => game.heightAt(x, z)), this.mat);
        this.mesh.name = 'tf-hill-marks';
        this.mesh.receiveShadow = true;
        this.mesh.renderOrder = -1;
        this.mesh.raycast = () => undefined;
        this.root.add(this.mesh);
      }
    }
    const reach = !st.batterySaver && !this.info.hidden ? HILL.reach[st.quality] ?? 0 : 0;
    this.info.reach = reach;
    this.root.visible = reach > 0 && !!this.mesh;
    this.fade.value.set(cam.x, 0, cam.z, Math.max(1, reach));
  }
}
