/**
 * GFX-PEAK-CLOUDS (LIVEOPS, see peak-clouds-model.ts): cap and banner clouds on the mountain tops. One instanced draw of soft
 * procedural puffs (no texture) around the summits found once per world; they build and sink with the weather, trail
 * downwind, take the scene's fog with distance and fade when the camera is inside them. No summits (v1 worlds) = nothing
 * drawn. ?peakclouds=0 off.
 */
import * as THREE from 'three';
import { fx } from './fx.ts';
import { windU } from './wind.ts';
import { capTarget, easeCap, findSummits, peakCloudsOn, puffSeeds, PUFFS, MAX_SUMMITS, type CapState, type Summit } from './peak-clouds-model.ts';

const VERT = /* glsl */ `
  attribute vec4 aSum; // xyz = top, w = mean slope
  attribute vec4 aSeed;
  uniform float uTime, uBase, uSpread, uHeight, uBanner, uAmount, uFogDensity, uHug;
  uniform vec2 uWind;
  varying vec2 vUv;
  varying float vA;
  varying float vFog;
  varying float vSeed;
  void main() {
    float ang = aSeed.x * 6.2831853 + uTime * 0.01;
    float rad = sqrt(aSeed.y) * uSpread;
    float down = aSeed.y * uBanner;
    vec3 c = vec3(aSum.x + cos(ang) * rad + uWind.x * down, aSum.y - aSum.w * rad * uHug + uBase + aSeed.z * uHeight, aSum.z + sin(ang) * rad + uWind.y * down);
    c.y += sin(uTime * 0.05 + aSeed.w * 20.0) * 3.0;
    float R = (22.0 + 20.0 * aSeed.z * (1.0 - 0.4 * aSeed.y)) * (0.8 + 0.4 * uAmount);
    vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    float d = length(cameraPosition - c);
    // pull the billboard toward the camera by most of its radius: a flat card through the slope would be cut by the ground
    vec3 toCam = (cameraPosition - c) / max(d, 1.0);
    vec3 wp = c + toCam * min(R * 0.9, d * 0.5) + (right * position.x + up * position.y) * R * 2.0;
    vA = step(aSeed.w, uAmount) * smoothstep(R * 0.6, R * 2.5, d);
    float fd = uFogDensity * d;
    vFog = 1.0 - exp(-fd * fd);
    vUv = position.xy;
    vSeed = aSeed.w;
    gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
  }
`;
const FRAG = /* glsl */ `
  uniform float uDay, uDark;
  uniform vec3 uFogColor;
  varying vec2 vUv;
  varying float vA;
  varying float vFog;
  varying float vSeed;
  float pcHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float pcNoise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(pcHash(i), pcHash(i + vec2(1.0, 0.0)), u.x), mix(pcHash(i + vec2(0.0, 1.0)), pcHash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  void main() {
    if (vA < 0.01) discard;
    vec2 p = vUv * 2.0;
    float n = pcNoise(p * 2.2 + vSeed * 31.0) * 0.6 + pcNoise(p * 5.1 + vSeed * 17.0) * 0.4;
    float a = 1.0 - smoothstep(0.35, 1.0, length(p) + (n - 0.5) * 0.5);
    if (a < 0.01) discard;
    float lit = clamp(0.55 + 0.45 * p.y + (n - 0.5) * 0.3, 0.0, 1.0);
    float day = mix(0.22, 1.0, uDay);
    vec3 top = vec3(1.0, 0.98, 0.95) * day * (1.0 - 0.9 * uDark); // linear: the colour-space step brightens greys a lot
    vec3 bot = mix(vec3(0.55, 0.60, 0.68), vec3(0.11, 0.12, 0.14), uDark) * day;
    vec3 col = mix(bot, top, lit * (1.0 - uDark * 0.55));
    col = mix(col, uFogColor, vFog * 0.6);
    gl_FragColor = vec4(col, a * vA * 0.85);
    #include <colorspace_fragment>
  }
`;

export class PeakClouds {
  readonly mesh: THREE.Mesh;
  private on: boolean;
  private key = '';
  private summits: Summit[] = [];
  private st: CapState = capTarget('clear');
  private sumAttr: THREE.InstancedBufferAttribute;
  private fogColor = new THREE.Color(0.74, 0.8, 0.88);
  private u = {
    uTime: fx.time,
    uBase: { value: 0 }, uSpread: { value: 40 }, uHeight: { value: 26 }, uBanner: { value: 70 }, uAmount: { value: 0 },
    uFogDensity: { value: 0 }, uHug: { value: 0 }, uWind: { value: new THREE.Vector2(1, 0) }, uDay: fx.day, uDark: { value: 0 },
    uFogColor: { value: this.fogColor },
  };
  /** For specs (window.__tfPeakClouds). */
  readonly info = { summits: [] as Summit[], amount: 0, base: 0, puffs: 0, force: null as string | null, hidden: false, tune: null as Partial<CapState> | null };

  private scene: THREE.Scene;

  constructor(scene: THREE.Scene, search: string) {
    this.scene = scene;
    this.on = peakCloudsOn(search);
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, -0.5, 0.5, 0, 0.5, 0.5, 0], 3));
    geo.setIndex([0, 1, 2, 2, 1, 3]);
    const n = PUFFS * MAX_SUMMITS;
    geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(puffSeeds(n), 4));
    this.sumAttr = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    geo.setAttribute('aSum', this.sumAttr);
    geo.instanceCount = 0;
    // not tone-mapped (unlike the sky dome, whose colours are authored for it): the rain exposure lift (timeGrade) washed grey rain clouds out to white in the A/B
    const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.u, transparent: true, depthWrite: false, fog: false, toneMapped: false });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.name = 'tf-peak-clouds';
    this.mesh.visible = false;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 7;
    if (this.on) {
      scene.add(this.mesh);
      (window as unknown as { __tfPeakClouds?: unknown }).__tfPeakClouds = this.info;
    }
  }

  /** Once per frame. `key` names the world (seed|map|version): the summits are searched again only when it changes. */
  update(dt: number, weather: string, quality: string, key: string, heightAt: (x: number, z: number) => number): void {
    if (!this.on) return;
    if (key !== this.key) {
      this.key = key;
      this.summits = findSummits(heightAt);
      this.info.summits = this.summits;
      const a = this.sumAttr.array as Float32Array;
      this.summits.forEach((s, k) => { for (let i = 0; i < PUFFS; i++) a.set([s.x, s.y, s.z, s.slope], (k * PUFFS + i) * 4); });
      this.sumAttr.needsUpdate = true;
      (this.mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = this.summits.length * PUFFS;
    }
    const target = capTarget(this.info.force ?? weather);
    this.st = this.info.force ? { ...target, ...(this.info.tune ?? {}) } : easeCap(this.st, target, dt);
    const low = quality === 'low';
    const u = this.u;
    u.uAmount.value = this.st.amount * (low ? 0.55 : 1);
    u.uBase.value = this.st.base;
    u.uSpread.value = this.st.spread;
    u.uHeight.value = this.st.height;
    u.uBanner.value = this.st.banner;
    u.uDark.value = this.st.dark;
    u.uHug.value = this.st.hug;
    u.uWind.value.copy(windU.dir.value).normalize();
    const fog = this.scene.fog as THREE.FogExp2 | null;
    u.uFogDensity.value = fog && (fog as THREE.FogExp2).isFogExp2 ? fog.density : 0; // density only: atmosphere.ts paints its own haze colour, the cloud fades to a neutral sky haze
    this.mesh.visible = !this.info.hidden && this.summits.length > 0 && u.uAmount.value > 0.02;
    this.info.amount = u.uAmount.value;
    this.info.base = this.st.base;
    this.info.puffs = this.mesh.visible ? this.summits.length * PUFFS : 0;
  }
}
