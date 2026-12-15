/**
 * GFX-FALLS (LIVEOPS; placement in falls-model.ts, the river data from riverbanks-env.ts): mountain water on v2
 * worlds. F1: a white-water ribbon over every steep reach of a river (one draw for the world): foam streaks racing
 * downstream, faster and whiter the steeper, broken into bands where the bed steps (white below each step, a calmer
 * glide after it); where the water drops in a fall the foam turns into long falling streaks. At the foot of each fall
 * a churning plunge pool spreads rings of foam downstream; at its lip, a wet rock on each side holds the water in.
 * Over the river ribbon (rivers-mesh.ts, WORLD, not edited). None on Low or battery saver; ?falls=0 off.
 */
import * as THREE from 'three';
import type { Game } from '@shared/types.ts';
import { FALLS, falls, fallsOn, whiteReaches, type Fall, type WhiteReach } from './falls-model.ts';
import { bankEnv } from './riverbanks-env.ts';
import { hash01 } from './riverbanks-model.ts';
import { rockGeometry } from './crags-art.ts';
import { riverRibbonHalf } from './world2/terrain-graded.ts';
import { fx } from './fx.ts';

const CAP_FALL = 32;
const MOVE_M = 10;

const NOISE = /* glsl */ `
  float fH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float fN(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(fH(i), fH(i + vec2(1.0, 0.0)), u.x), mix(fH(i + vec2(0.0, 1.0)), fH(i + vec2(1.0, 1.0)), u.x), u.y); }
`;

const WW_VERT = /* glsl */ `
  attribute float aEdge;
  attribute float aHalf;
  attribute float aS;
  attribute float aG;
  varying float vEdge;
  varying float vHalf;
  varying float vS;
  varying float vG;
  #include <fog_pars_vertex>
  void main() {
    vEdge = aEdge; vHalf = aHalf; vS = aS; vG = aG;
    vec4 mvPosition = viewMatrix * modelMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const WW_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uDay;
  uniform float uRain;
  varying float vEdge;
  varying float vHalf;
  varying float vS;
  varying float vG;
  #include <fog_pars_fragment>
  ${NOISE}
  void main() {
    float w = clamp((vG - ${FALLS.wwStart.toFixed(3)}) / ${(FALLS.wwFull - FALLS.wwStart).toFixed(3)}, 0.0, 1.0);
    float fall = smoothstep(0.35, 0.9, vG);
    float across = vEdge * vHalf;
    float speed = 1.3 + 4.5 * min(vG, 1.0);
    float along = vS - uTime * speed;
    // the bed steps every ~9 m (fixed in the bed, not moving): white just below a step, a smoother glide after it
    float cell = floor(vS / 9.0);
    float band = fract(vS / 9.0 + 0.18 * sin(across * 0.5 + cell * 2.3));
    float stepFoam = smoothstep(0.0, 0.06, band) * smoothstep(0.6, 0.08, band);
    // churn: fast blotches carried downstream, and streaks drawn out along the flow
    float churn = fN(vec2(across * 1.7, along * 1.1)) * 0.55 + fN(vec2(across * 3.9 + 7.0, along * 2.4)) * 0.45;
    float streak = fN(vec2(across * 2.6, along * 0.22));
    float base = churn * (0.6 + 0.7 * stepFoam) + 0.2 * streak;
    float rapid = smoothstep(0.5 - 0.3 * w, 0.8 - 0.2 * w, base);
    // a fall: long bright ropes of water with thinner gaps between them, white all over where it drops hardest
    float ropes = smoothstep(0.25, 0.65, fN(vec2(across * 2.2, along * 0.12))) * (0.6 + 0.4 * fN(vec2(across * 5.0, along * 0.5)));
    float foam = mix(rapid, 0.55 + 0.45 * ropes, fall) * mix(0.45, 1.0, w);
    // the white water runs down the channel, thinning toward the banks
    foam *= smoothstep(1.0, 0.6, abs(vEdge));
    foam = min(1.0, foam * (1.0 + 0.35 * uRain));
    if (foam < 0.03) discard;
    vec3 c = mix(vec3(0.5, 0.57, 0.6), vec3(0.96, 0.98, 0.99), uDay);
    gl_FragColor = vec4(c, min(0.97, foam * 1.35));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

const POOL_VERT = /* glsl */ `
  attribute float aDrop;
  varying vec2 vP;
  varying float vDrop;
  #include <fog_pars_vertex>
  void main() {
    vP = position.xz;
    vDrop = aDrop;
    vec4 mvPosition = viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;
const POOL_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uDay;
  varying vec2 vP;
  varying float vDrop;
  #include <fog_pars_fragment>
  ${NOISE}
  void main() {
    // local units: the pool is a unit disc, +z downstream; the water lands at z = -0.35
    vec2 q = vP - vec2(0.0, -0.35);
    float d = length(q * vec2(1.0, 0.8));
    float strength = clamp(0.7 + vDrop / 12.0, 0.75, 1.0);
    // the boil where the water lands: bright churn
    float boil = smoothstep(0.8, 0.05, d) * (0.65 + 0.35 * fN(vec2(atan(q.x, q.y) * 2.5, d * 6.0 - uTime * 3.0)));
    // rings of foam pushed out and carried downstream
    float r = d * 5.0 - uTime * 0.9;
    float rings = smoothstep(0.42, 0.82, fN(vec2(atan(q.x, q.y) * 3.0, r))) * smoothstep(1.2, 0.35, d);
    float drift = smoothstep(0.35, 0.75, fN(vec2(vP.x * 4.0, vP.y * 2.5 - uTime * 1.2))) * smoothstep(-0.2, 0.4, vP.y) * smoothstep(1.0, 0.5, length(vP));
    float a = max(boil, max(rings, drift) * 0.9) * strength;
    a *= smoothstep(1.0, 0.85, length(vP));
    if (a < 0.03) discard;
    vec3 c = mix(vec3(0.52, 0.58, 0.62), vec3(0.96, 0.98, 0.99), uDay);
    gl_FragColor = vec4(c, min(0.97, a * 1.2));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

function poolGeometry(): THREE.BufferGeometry {
  const g = new THREE.CircleGeometry(1, 28, 0, Math.PI * 2);
  g.rotateX(-Math.PI / 2);
  return g;
}

/** The white-water ribbon of all steep reaches (world coordinates, one geometry). */
export function whiteGeometry(reaches: readonly WhiteReach[]): THREE.BufferGeometry {
  const pos: number[] = [], edge: number[] = [], half: number[] = [], sAt: number[] = [], gAt: number[] = [], idx: number[] = [];
  for (const r of reaches) {
    const h = riverRibbonHalf(r.width) * 0.92;
    const base = pos.length / 3;
    r.pts.forEach((p, i) => {
      const y = p.surface + 0.05;
      pos.push(p.x + p.nx * h, y, p.z + p.nz * h, p.x - p.nx * h, y, p.z - p.nz * h);
      edge.push(-1, 1);
      half.push(h, h);
      sAt.push(p.s, p.s);
      // the ends fade in over one sample
      const g = i === 0 || i === r.pts.length - 1 ? 0 : p.g;
      gAt.push(g, g);
      if (i > 0) {
        const k = base + (i - 1) * 2;
        idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      }
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aEdge', new THREE.Float32BufferAttribute(edge, 1));
  g.setAttribute('aHalf', new THREE.Float32BufferAttribute(half, 1));
  g.setAttribute('aS', new THREE.Float32BufferAttribute(sAt, 1));
  g.setAttribute('aG', new THREE.Float32BufferAttribute(gAt, 1));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

export class Falls {
  /** For specs (window.__tfFalls). */
  readonly info = { on: true, reach: 0, hidden: false, reaches: [] as WhiteReach[], falls: [] as Fall[], whiteM: 0, shown: { pool: 0, lip: 0 } };
  private readonly root = new THREE.Group();
  private readonly white: THREE.Mesh;
  private readonly pool: THREE.InstancedMesh;
  private readonly poolDrop: THREE.InstancedBufferAttribute;
  private readonly lip: THREE.InstancedMesh;
  private readonly u = { uTime: fx.time, uDay: { value: 1 }, uRain: fx.rain };
  private key = '';
  private last = { x: Infinity, z: Infinity, reach: -1 };
  private readonly dummy = new THREE.Object3D();
  private readonly col = new THREE.Color();

  constructor(scene: THREE.Scene, search: string) {
    this.info.on = fallsOn(search);
    this.root.name = 'tf-falls';
    const ww = new THREE.ShaderMaterial({
      vertexShader: WW_VERT, fragmentShader: WW_FRAG, transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...this.u },
    });
    this.white = new THREE.Mesh(new THREE.BufferGeometry(), ww);
    this.white.renderOrder = 4; // after the river ribbon (3)
    const pm = new THREE.ShaderMaterial({
      vertexShader: POOL_VERT, fragmentShader: POOL_FRAG, transparent: true, depthWrite: false, fog: true,
      polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
      uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...this.u },
    });
    this.pool = new THREE.InstancedMesh(poolGeometry(), pm, CAP_FALL);
    this.poolDrop = new THREE.InstancedBufferAttribute(new Float32Array(CAP_FALL), 1);
    this.pool.geometry.setAttribute('aDrop', this.poolDrop);
    this.pool.renderOrder = 5;
    // wet rock: darker and glossier than the dry crags
    this.lip = new THREE.InstancedMesh(rockGeometry(0), new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.45, metalness: 0 }), CAP_FALL * 2);
    this.lip.castShadow = true;
    this.lip.receiveShadow = true;
    for (const m of [this.white, this.pool, this.lip]) {
      m.frustumCulled = m === this.white;
      m.raycast = () => undefined;
      this.root.add(m);
    }
    this.pool.count = this.lip.count = 0;
    if (!this.info.on) return;
    scene.add(this.root);
    (window as unknown as { __tfFalls?: unknown }).__tfFalls = this.info;
  }

  update(game: Game, cam: THREE.Vector3): void {
    if (!this.info.on) return;
    const st = game.state;
    const key = `${st.seed}|${st.mapId}|${st.worldV ?? 1}`;
    if (key !== this.key) {
      this.key = key;
      const env = bankEnv(st);
      this.info.reaches = env ? whiteReaches(env) : [];
      this.info.falls = env ? falls(env) : [];
      this.info.whiteM = Math.round(this.info.reaches.reduce((a, r) => a + r.pts[r.pts.length - 1]!.s - r.pts[0]!.s, 0));
      this.white.geometry.dispose();
      this.white.geometry = whiteGeometry(this.info.reaches);
      this.last.reach = -1;
    }
    const t = ((st.timeOfDay % 1) + 1) % 1;
    this.u.uDay.value = Math.max(0.15, Math.min(1, (0.5 - Math.abs(t - 0.5)) * 6 - 0.6));
    const reach = !st.batterySaver && !this.info.hidden ? FALLS.reach[st.quality] ?? 0 : 0;
    this.info.reach = reach;
    this.root.visible = reach > 0;
    if (!reach) return;
    if (reach === this.last.reach && Math.hypot(cam.x - this.last.x, cam.z - this.last.z) < MOVE_M) return;
    this.last = { x: cam.x, z: cam.z, reach };
    this.refill(game, cam, reach);
  }

  private refill(game: Game, cam: THREE.Vector3, reach: number): void {
    let np = 0, nl = 0;
    for (const f of this.info.falls) {
      if (np >= CAP_FALL || Math.hypot(f.fx - cam.x, f.fz - cam.z) > reach) continue;
      // the pool: spread round the foot, wider for a taller fall, its +z downstream
      const r = f.width * (0.7 + Math.min(0.4, f.drop * 0.04));
      this.dummy.position.set(f.fx, f.foot + 0.08, f.fz);
      this.dummy.rotation.set(0, f.flow, 0);
      this.dummy.scale.set(r * 0.85, 1, r * 1.4); // the channel holds it across, the current draws it out
      this.dummy.updateMatrix();
      this.pool.setMatrixAt(np, this.dummy.matrix);
      this.poolDrop.setX(np, f.drop);
      np++;
      // a wet rock either side of the lip, as wide as the channel lets it be; the water pours between them
      const tx = Math.sin(f.flow), tz = Math.cos(f.flow);
      for (const side of [-1, 1] as const) {
        const u = hash01(f.river, Math.round(f.x * 7 + f.z * 13) + side);
        const s = 1.1 + 0.5 * u + Math.min(0.8, f.drop * 0.06);
        const off = f.width / 2 + s * 0.35;
        const x = f.x + tz * off * side + tx * 0.6, z = f.z - tx * off * side + tz * 0.6;
        const y = Math.min(game.heightAt(x, z), f.top) - s * 0.25;
        this.dummy.position.set(x, y, z);
        this.dummy.rotation.set(0, u * Math.PI * 2, 0);
        this.dummy.scale.set(s, s * 0.8, s);
        this.dummy.updateMatrix();
        this.lip.setMatrixAt(nl, this.dummy.matrix);
        this.lip.setColorAt(nl, this.col.setRGB(0.42 + 0.06 * u, 0.44 + 0.06 * u, 0.43 + 0.05 * u));
        nl++;
      }
    }
    this.pool.count = np;
    this.lip.count = nl;
    this.pool.instanceMatrix.needsUpdate = this.lip.instanceMatrix.needsUpdate = this.poolDrop.needsUpdate = true;
    if (this.lip.instanceColor) this.lip.instanceColor.needsUpdate = true;
    this.info.shown = { pool: np, lip: nl };
  }
}

