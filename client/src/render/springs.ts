/**
 * GFX-SPRINGS (LIVEOPS; placement in springs-model.ts / springs-env.ts): the springs of v2 Moontrail worlds. Each is a
 * small clear pool at the foot of a steeper slope, ringed by wet stones and dark moss, and its overflow runs away down
 * the fall line as a rill that glints as it flows, until it reaches the water or soaks away. Built once per world (the
 * cells are worked through a few per frame, so loading never stalls) into 5 draws: the pools (a dark clear surface that
 * mirrors the sky at a glancing angle), one draped mesh of rills and moss (flow glints in its shader, faded out toward
 * SPRING.view[quality]), the stones; S2: marsh marigolds round the rim and down the rill's wet banks, ferns on
 * the seeping bank above the pool, swaying in the world wind (2 draws). None on Low or battery saver; ?springs=0 off.
 */
import * as THREE from 'three';
import type { Game } from '@shared/types.ts';
import { SPRING, cellSpring, springPlants, springsOn, waterPts, type Spring, type SpringEnv } from './springs-model.ts';
import { springEnv } from './springs-env.ts';
import { rockGeometry } from './crags-art.ts';
import { marigoldGeometry } from './marsh-art.ts';
import { floorGeometry } from './woodfloor-art.ts';
import { windU } from './wind.ts';
import { fx } from './fx.ts';

const rnd = (i: number): number => {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** The draped rills and moss rings of every spring: vertex colours with alpha, `aAlong` (m) and `aMid` (1 on the water). */
export function rillGeometry(list: readonly Spring[], h: (x: number, z: number) => number): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], along: number[] = [], mid: number[] = [], idx: number[] = [];
  const moss = [0.03, 0.055, 0.018], mud = [0.035, 0.028, 0.018], water = [0.05, 0.07, 0.075];
  list.forEach((s, si) => {
    // the moss ring round the pool
    const NS = 18, ring = [s.r * 0.95, s.r + 0.35, s.r + 1.0];
    const b0 = pos.length / 3;
    for (let j = 0; j < ring.length; j++) for (let i = 0; i < NS; i++) {
      const a = (i / NS) * Math.PI * 2;
      const rr = j === 0 ? ring[0]! : ring[j]! * (0.75 + 0.5 * rnd(si * 31 + i * 3 + j));
      const x = s.x + Math.sin(a) * rr, z = s.z + Math.cos(a) * rr;
      pos.push(x, h(x, z) + 0.04, z);
      const k = 0.8 + 0.4 * rnd(si * 7 + i);
      col.push(moss[0]! * k, moss[1]! * k, moss[2]! * k, j === 2 ? 0 : 0.9);
      along.push(0);
      mid.push(0);
    }
    for (let j = 0; j < ring.length - 1; j++) for (let i = 0; i < NS; i++) {
      const a = b0 + j * NS + i, b = b0 + j * NS + ((i + 1) % NS), c = a + NS, d = b + NS;
      idx.push(a, c, b, b, c, d);
    }
    // the rill: wet bank, water, wet bank, with a mossy margin outside
    let prev = -1, run = 0;
    s.rill.forEach((p, i) => {
      const q0 = s.rill[Math.max(0, i - 1)]!, q1 = s.rill[Math.min(s.rill.length - 1, i + 1)]!;
      const tx = q1.x - q0.x, tz = q1.z - q0.z, l = Math.hypot(tx, tz) || 1;
      const nx = -tz / l, nz = tx / l;
      if (i > 0) run += Math.hypot(p.x - s.rill[i - 1]!.x, p.z - s.rill[i - 1]!.z);
      // it soaks away over its last steps (or simply thins out at the length cap)
      const tail = Math.min(1, (s.rill.length - 1 - i) / 5);
      const head = Math.min(1, (i + 1) / 2);
      const fade = Math.min(tail, head);
      const base = pos.length / 3;
      const w = p.w * (0.6 + 0.4 * tail);
      for (const [o, c, al, m] of [[-2.4, moss, 0, 0], [-1, mud, 0.85, 0], [0, water, 0.95, 1], [1, mud, 0.85, 0], [2.4, moss, 0, 0]] as const) {
        const jig = 0.85 + 0.3 * rnd(si * 97 + i * 5 + o * 13);
        const x = p.x + nx * w * 0.5 * o * jig, z = p.z + nz * w * 0.5 * o * jig;
        pos.push(x, h(x, z) + 0.05, z);
        col.push(c[0]!, c[1]!, c[2]!, al * fade);
        along.push(run);
        mid.push(m);
      }
      if (prev >= 0) for (let m = 0; m < 4; m++) idx.push(prev + m, base + m, prev + m + 1, prev + m + 1, base + m, base + m + 1);
      prev = base;
    });
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setAttribute('aAlong', new THREE.Float32BufferAttribute(along, 1));
  g.setAttribute('aMid', new THREE.Float32BufferAttribute(mid, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

export class Springs {
  /** For specs (window.__tfSprings). */
  readonly info = { on: true, view: 0, hidden: false, built: false, springs: [] as Spring[], stones: 0, marigolds: 0, ferns: 0 };
  private readonly root = new THREE.Group();
  private readonly rillMat: THREE.MeshStandardMaterial;
  private readonly poolMat: THREE.MeshStandardMaterial;
  private readonly stoneMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.55, metalness: 0 });
  private readonly fade = { value: new THREE.Vector4(0, 0, 0, 1) };
  private key = '';
  private env: SpringEnv | null = null;
  private todo: [number, number][] = [];
  private found: Spring[] = [];
  private water: ReturnType<typeof waterPts> = [];

  constructor(scene: THREE.Scene, search: string) {
    this.info.on = springsOn(search);
    this.root.name = 'tf-springs';
    this.rillMat = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 0.35, metalness: 0, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    this.rillMat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uTfFade: this.fade, uTfTime: fx.time });
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aAlong;\nattribute float aMid;\nvarying float vTfAlong;\nvarying float vTfMid;\nvarying vec3 vTfW;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvTfAlong = aAlong;\nvTfMid = aMid;\nvTfW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec4 uTfFade;\nuniform float uTfTime;\nvarying float vTfAlong;\nvarying float vTfMid;\nvarying vec3 vTfW;')
        .replace('#include <dithering_fragment>', `#include <dithering_fragment>
  {
    // flow: small bright glints running downstream on the water line
    float m = smoothstep(0.35, 1.0, vTfMid);
    float g = pow(max(0.0, sin(vTfAlong * 5.3 - uTfTime * 4.2 + sin(vTfAlong * 1.7) * 2.0)), 14.0);
    gl_FragColor.rgb += vec3(0.55, 0.62, 0.66) * g * m * (0.35 + 0.65 * smoothstep(0.0, 1.0, gl_FragColor.a));
    gl_FragColor.a *= 1.0 - smoothstep(uTfFade.w * 0.65, uTfFade.w, distance(vTfW.xz, uTfFade.xz));
  }`);
    };
    this.rillMat.customProgramCacheKey = () => 'tf-springs-rill';
    // the pool: deep clear water that mirrors the sky at a glancing angle
    this.poolMat = new THREE.MeshStandardMaterial({ color: 0x15231d, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.94 });
    this.poolMat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uTfTime: fx.time });
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uTfTime;')
        .replace('#include <dithering_fragment>', `#include <dithering_fragment>
  {
    vec3 vd = normalize(vViewPosition);
    float fres = 0.06 + 0.55 * pow(1.0 - abs(dot(normalize(vNormal), -vd)), 4.0);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.5, 0.6, 0.7), fres);
  }`);
    };
    this.poolMat.customProgramCacheKey = () => 'tf-springs-pool';
    if (!this.info.on) return;
    scene.add(this.root);
    (window as unknown as { __tfSprings?: unknown }).__tfSprings = this.info;
  }

  update(game: Game, cam: THREE.Vector3): void {
    if (!this.info.on) return;
    const st = game.state;
    const key = `${st.seed}|${st.mapId}|${st.worldV ?? 1}`;
    if (key !== this.key) {
      this.key = key;
      for (const c of [...this.root.children]) { this.root.remove(c); (c as THREE.Mesh).geometry.dispose(); }
      this.env = springEnv(st);
      this.found = [];
      this.todo = [];
      this.info.built = false;
      this.info.springs = [];
      this.info.stones = 0;
      this.info.marigolds = 0;
      this.info.ferns = 0;
      if (this.env) {
        this.water = waterPts(this.env);
        const n = Math.ceil(980 / SPRING.cell);
        for (let cx = -n; cx < n; cx++) for (let cz = -n; cz < n; cz++) this.todo.push([cx, cz]);
      }
    }
    // work through the cells a few per frame, then build once
    if (this.env && this.todo.length) {
      for (let k = 0; k < 40 && this.todo.length; k++) {
        const [cx, cz] = this.todo.pop()!;
        const s = cellSpring(this.env, st.seed, cx, cz, this.water);
        if (s) this.found.push(s);
      }
      if (!this.todo.length) this.build(game);
    }
    const view = this.env && !st.batterySaver && !this.info.hidden ? SPRING.view[st.quality] ?? 0 : 0;
    this.info.view = view;
    this.root.visible = view > 0 && this.info.built;
    this.fade.value.set(cam.x, 0, cam.z, Math.max(1, view));
  }

  /** S2: a plant material that leans downwind and flutters (the world wind), the root kept still. */
  private swayMat(): THREE.MeshStandardMaterial {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9, metalness: 0, side: THREE.DoubleSide });
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uTfTime: fx.time, uTfWind: windU.dir, uTfStr: windU.str, uTfGust: windU.gust, uTfSway: windU.sway });
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTfTime;\nuniform vec2 uTfWind;\nuniform float uTfStr;\nuniform float uTfGust;\nuniform float uTfSway;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
  #ifdef USE_INSTANCING
  {
    mat3 im = mat3(instanceMatrix);
    vec3 wl = transpose(im) * vec3(uTfWind.x, 0.0, uTfWind.y) / dot(im[0], im[0]);
    float ph = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.23;
    float lean = 0.08 * uTfStr + 0.1 * uTfGust + 0.03 * sin(uTfTime * 2.3 + ph) * (0.4 + uTfStr);
    float h = clamp(transformed.y / 0.45, 0.0, 1.6);
    transformed += wl * lean * h * h * uTfSway;
  }
  #endif`);
    };
    m.customProgramCacheKey = () => 'tf-springs-plant';
    return m;
  }

  private build(game: Game): void {
    const list = this.found;
    const h = (x: number, z: number) => game.heightAt(x, z);
    this.info.springs = list;
    this.info.built = true;
    if (!list.length) return;
    // pools: a level disc at the ground height of its middle plus a little (the uphill side sinks into the bank,
    // the ring stones hide the small downhill lip)
    const disc = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2);
    const pools = new THREE.InstancedMesh(disc, this.poolMat, list.length);
    const d = new THREE.Object3D();
    list.forEach((s, i) => {
      d.position.set(s.x, h(s.x, s.z) + 0.07, s.z);
      d.rotation.set(0, rnd(i) * Math.PI, 0);
      d.scale.set(s.r * 1.1, 1, s.r * 1.0);
      d.updateMatrix();
      pools.setMatrixAt(i, d.matrix);
    });
    pools.computeBoundingSphere();
    pools.receiveShadow = true;
    pools.raycast = () => undefined;
    pools.name = 'tf-springs-pools';
    this.root.add(pools);
    // rills and moss
    const rills = new THREE.Mesh(rillGeometry(list, h), this.rillMat);
    rills.name = 'tf-springs-rills';
    rills.receiveShadow = true;
    rills.renderOrder = -1;
    rills.raycast = () => undefined;
    this.root.add(rills);
    // wet stones round the pools
    const all = list.flatMap((s) => s.stones);
    this.info.stones = all.length;
    if (all.length) {
      const stones = new THREE.InstancedMesh(rockGeometry(1), this.stoneMat, all.length);
      const c = new THREE.Color();
      all.forEach((q, i) => {
        d.position.set(q.x, h(q.x, q.z) - q.s * 0.25, q.z);
        d.rotation.set(0, q.yaw, 0);
        d.scale.set(q.s, q.s * 0.65, q.s * 1.1);
        d.updateMatrix();
        stones.setMatrixAt(i, d.matrix);
        // wet: darker, a little green from the moss
        const v = 0.42 + 0.15 * rnd(i * 3 + 2);
        stones.setColorAt(i, c.setRGB(v * 0.9, v, v * 0.85));
      });
      stones.computeBoundingSphere();
      stones.castShadow = stones.receiveShadow = true;
      stones.raycast = () => undefined;
      stones.name = 'tf-springs-stones';
      this.root.add(stones);
    }
    // S2: marigolds round the rim and down the rill, ferns on the bank above (2 draws)
    const plants = list.flatMap((s) => springPlants(s, game.state.seed));
    const mat = this.swayMat();
    for (const kind of ['marigold', 'fern'] as const) {
      const ps = plants.filter((p) => p.kind === kind);
      if (!ps.length) continue;
      const m = new THREE.InstancedMesh(kind === 'marigold' ? marigoldGeometry() : floorGeometry('fern'), mat, ps.length);
      const c = new THREE.Color();
      ps.forEach((p, i) => {
        d.position.set(p.x, h(p.x, p.z) - 0.02, p.z);
        d.rotation.set(0, p.yaw, 0);
        d.scale.setScalar(p.s);
        d.updateMatrix();
        m.setMatrixAt(i, d.matrix);
        // the ferns by a spring are a fresh deep green (wet shade), the marigolds as drawn
        if (kind === 'fern') m.setColorAt(i, c.setRGB(0.75 + 0.2 * rnd(i), 0.95 + 0.1 * rnd(i + 9), 0.7));
        else m.setColorAt(i, c.setRGB(1, 1, 1));
      });
      m.computeBoundingSphere();
      m.receiveShadow = true;
      m.raycast = () => undefined;
      m.name = `tf-springs-${kind}`;
      this.root.add(m);
      if (kind === 'marigold') this.info.marigolds = ps.length;
      else this.info.ferns = ps.length;
    }
  }
}
