import * as THREE from 'three';
import { BOLT, type Seg, boltLight, boltSpot, groundBolt, isSpider, spiderBolt, stormboltsOff } from './stormbolts-model';

/**
 * GFX-STORMBOLTS (LIVEOPS) — the lightning channel for the game's own `lightning` fx event (the one that already drives
 * the sky flash and the thunder): B1 a forked cloud-to-ground bolt, B2 sometimes a cloud-to-cloud spider instead. One
 * instanced ribbon draw (camera-facing segments, a white core in a violet glow, additive) only while a bolt is lit; the
 * brightness follows the flash envelope in onBeforeRender, so the layer needs no per-frame hook. 0 lights.
 * `?stormbolts=0` off; `window.__tfStormBolts` = {stats, force({bearing?, spider?, hold?})}.
 */

const VERT = /* glsl */ `
attribute vec4 aA;  // a.xyz, kind (0 branch, 1 main channel, 2 ground glow)
attribute vec4 aB;  // b.xyz, width
uniform float uMain, uBranch, uAfter;
varying vec2 vQ;
varying float vK, vKind;
void main(){
  float kind = aA.w;
  vec3 p;
  if (kind > 1.5) {
    vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    p = aA.xyz + (right*(position.x*2. - 1.) + up*position.y)*aB.w;
    vK = uMain;
  } else {
    p = mix(aA.xyz, aB.xyz, position.x);
    vec3 side = normalize(cross(aB.xyz - aA.xyz, cameraPosition - p) + 1e-5);
    p += side*position.y*aB.w*4.;
    vK = kind > .5 ? max(uMain, uAfter) : max(uBranch, uAfter*.5);
  }
  vQ = vec2(position.x*2. - 1., position.y);
  vKind = kind;
  gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.);
}`;

const FRAG = /* glsl */ `
uniform float uAfter, uMain;
varying vec2 vQ;
varying float vK, vKind;
void main(){
  vec3 c;
  if (vKind > 1.5) {
    float r = length(vQ);
    c = vec3(.75, .72, 1.)*exp(-r*r*4.)*.9;
  } else {
    float y = abs(vQ.y);
    float core = 1. - smoothstep(.06, .2, y);
    float glow = exp(-y*5.)*.45;
    vec3 hot = mix(vec3(.62, .55, 1.), vec3(.95, .96, 1.), uAfter > uMain ? .2 : 1.);
    c = hot*core + vec3(.55, .48, 1.)*glow;
  }
  c *= vK;
  if (max(c.r, c.b) < .004) discard;
  gl_FragColor = vec4(c, 1.);
  #include <colorspace_fragment>
}`;

type Ev = { type: string; name?: string; x?: number; z?: number };
type Stats = { off: boolean; strikes: number; spiders: number; segs: number; lit: number };
type Force = { bearing?: number; spider?: boolean; hold?: number };

export type StormBolts = {
  stats: Stats;
  handle(ev: Ev, st: { player: { position: { x: number; z: number } } }, heightAt: (x: number, z: number) => number): void;
};

export function createStormBolts(scene: THREE.Scene): StormBolts {
  const off = typeof location !== 'undefined' && stormboltsOff(location.search);
  const stats: Stats = { off, strikes: 0, spiders: 0, segs: 0, lit: 0 };
  let api: StormBolts | null = null;
  let lastSt: { player: { position: { x: number; z: number } } } | null = null;
  let lastH: ((x: number, z: number) => number) | null = null;
  let hold = -1; // QA: freeze the bolt at this many seconds after the strike
  if (typeof window !== 'undefined')
    (window as unknown as { __tfStormBolts: unknown }).__tfStormBolts = {
      stats,
      force: (f: Force = {}) => {
        if (!api || !lastSt || !lastH) return false;
        hold = f.hold ?? -1;
        const p = lastSt.player.position, b = f.bearing ?? 0;
        strike(p.x, p.z, p.x + Math.cos(b) * 60, p.z + Math.sin(b) * 60, lastH, f.spider);
        return true;
      },
    };
  const n = BOLT.maxSegs + 1;
  const g = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(1, 2, 1, 1);
  quad.translate(0.5, 0, 0);
  g.index = quad.index;
  g.setAttribute('position', quad.getAttribute('position'));
  const aA = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage);
  const aB = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aA', aA);
  g.setAttribute('aB', aB);
  g.instanceCount = 0;
  const U = { uMain: { value: 0 }, uBranch: { value: 0 }, uAfter: { value: 0 } };
  const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
  const mesh = new THREE.Mesh(g, mat);
  mesh.name = 'stormbolts';
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = false;
  mesh.visible = false;
  mesh.renderOrder = 3;
  mesh.raycast = () => {};
  if (!off) scene.add(mesh);
  let t0 = -1e9;
  let seed = 0x7a11;
  let broken = false;
  const clock = () => (typeof performance !== 'undefined' ? performance.now() / 1000 : 0);

  mesh.onBeforeRender = () => {
    const t = hold >= 0 ? hold : clock() - t0;
    const [m, b, a] = boltLight(t);
    U.uMain.value = m;
    U.uBranch.value = b;
    U.uAfter.value = a;
    stats.lit = Math.round(Math.max(m, a) * 100) / 100;
    if (hold < 0 && t > 0.6 + BOLT.afterS) mesh.visible = false;
  };

  function strike(px: number, pz: number, ex: number, ez: number, heightAt: (x: number, z: number) => number, spider?: boolean): void {
    if (off || broken) return;
    try {
      seed = (seed * 1103515245 + 12345) >>> 0;
      const sp = spider ?? isSpider(seed);
      const s = boltSpot(px, pz, ex, ez, sp ? BOLT.spiderFar : 1);
      const ground = heightAt(s.x, s.z);
      const segs: Seg[] = sp ? spiderBolt(seed, s.x, s.z, ground) : groundBolt(seed, s.x, s.z, ground);
      let i = 0;
      for (const q of segs) {
        aA.setXYZW(i, q.a[0], q.a[1], q.a[2], q.main ? 1 : 0);
        aB.setXYZW(i, q.b[0], q.b[1], q.b[2], q.w);
        i++;
      }
      if (!sp) { aA.setXYZW(i, s.x, ground + 3, s.z, 2); aB.setXYZW(i, 0, 0, 0, 16); i++; } // the glow where it strikes
      aA.needsUpdate = aB.needsUpdate = true;
      g.instanceCount = i;
      stats.segs = i;
      stats.strikes++;
      if (sp) stats.spiders++;
      t0 = clock();
      mesh.visible = true;
    } catch (err) {
      broken = true;
      mesh.visible = false;
      console.warn('[stormbolts] disabled', err);
    }
  }

  api = {
    stats,
    handle(ev, st, heightAt) {
      lastSt = st;
      lastH = heightAt;
      if (ev.type !== 'fx' || ev.name !== 'lightning' || typeof ev.x !== 'number' || typeof ev.z !== 'number') return;
      hold = -1;
      strike(st.player.position.x, st.player.position.z, ev.x, ev.z, heightAt);
    },
  };
  return api;
}
