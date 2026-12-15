/**
 * WORLD W103 RAIN-PUDDLES — the drawn layer (placement and fill: puddles-model.ts). Near the camera every puddle that
 * holds water is a flat water surface laid at the spot's ground plus a little depth: the ground around rises out of it,
 * as with a real puddle. The water mirrors the live sky (the sky dome's own colour and sun uniforms are shared, so a grey
 * rain sky gives grey puddles and a clear evening gold ones), more at grazing angles (Fresnel), with the sun glinting
 * off it; a soft dark wet rim lies round it. While it rains, rings spread on the puddles near you. v2 worlds only;
 * ?puddles=0 off. QA: window.__tfPuddles (stats, setWet).
 */
import * as THREE from 'three';
import type { Game } from '@shared/types.ts';
import { PUDDLE, puddleFill, puddleSites, puddleSitesV1, puddleSize, wetnessStep, type PuddleSite } from './puddles-model';
import { createHeightContext } from '@shared/terrain.ts';
import { v1Paths } from './v1-paths-model';
import { groundFix } from '../mesh-ground'; // W105: v1 puddles sit on the DRAWN ground (near patch)
import { roadsideCtx } from './roadside-mesh';
import { SplashDrops } from './splash-drops';
import { wetFeet } from './wet-feet'; // W104 WET-STEPS: the puddles drawn → the print layer; its splashes → here

/** Drawn within this distance of the camera; at most this many puddles and rain rings. */
export const PUDDLE_DRAW = { nearM: 140, max: 160, ringsNearM: 28, ringsMax: 220, ringLifeS: 0.9, ringsPerPuddle: 3 } as const;

const WATER_VS = /* glsl */ `
  varying vec3 vWorld;
  varying vec2 vUv;
  varying float vSeed;
  #include <fog_pars_vertex>
  void main() {
    vSeed = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453);
    vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    vUv = uv;
    vec4 mvPosition = viewMatrix * w;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;
const WATER_FS = /* glsl */ `
  #define OVER 1.3
  uniform vec3 skyTop;
  uniform vec3 skyMid;
  uniform vec3 sunDir;
  uniform vec3 sunColor;
  uniform vec3 deep;
  uniform float opacity;
  uniform float time;
  varying vec3 vWorld;
  varying vec2 vUv;
  varying float vSeed;
  #include <fog_pars_fragment>
  void main() {
    vec3 V = normalize(cameraPosition - vWorld);
    float cosT = clamp(V.y, 0.0, 1.0);
    float fres = 0.02 + 0.98 * pow(1.0 - cosT, 5.0);
    // the mirrored sky: the reflected ray goes up at the same angle the eye looks down
    vec3 sky = mix(skyMid, skyTop, pow(cosT, 1.2));
    // a faint wind / rain ripple so the mirror is not one flat colour
    float rip = sin(vWorld.x * 7.0 + time * 1.7) * sin(vWorld.z * 6.3 - time * 1.3) * 0.5 + 0.5;
    float refl = clamp(0.4 + fres * 1.6 + (rip - 0.5) * 0.12, 0.0, 0.95);
    vec3 col = mix(deep, sky * 1.08, refl);
    vec3 R = reflect(-V, vec3(0.0, 1.0, 0.0));
    float glint = pow(max(dot(R, normalize(sunDir)), 0.0), 220.0) * step(0.0, sunDir.y);
    col += sunColor * glint * 1.6;
    // a lobed, uneven shore (per puddle), not a perfect ellipse; the disc is drawn OVER times larger to hold the lobes
    vec2 q = vUv - 0.5;
    float ang = atan(q.y, q.x);
    float wob = 1.0 + 0.16 * sin(3.0 * ang + vSeed * 6.283) + 0.09 * sin(5.0 * ang + vSeed * 17.0) + 0.05 * sin(8.0 * ang + vSeed * 41.0);
    float d = length(q) * 2.0 * OVER / wob;
    float a = opacity * (1.0 - smoothstep(0.8, 1.0, d));
    gl_FragColor = vec4(col, a);
    #include <fog_fragment>
  }`;

function rimTexture(): THREE.Texture {
  const s = 64;
  const cv = document.createElement('canvas');
  cv.width = cv.height = s;
  const g = cv.getContext('2d')!;
  const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.6, 'rgba(255,255,255,0.75)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, s, s);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

interface Ring { i: number; x: number; z: number; y: number; age: number; size: number }

export class PuddlesView {
  readonly group = new THREE.Group();
  readonly stats = { sites: 0, shown: 0, rings: 0, wet: 0, weather: '', splashes: 0, drops: 0, sample: [] as { x: number; z: number; fill: number; yaw: number }[] };
  private readonly off: boolean;
  private built = '';
  private sites: PuddleSite[] = [];
  private wet = 0;
  private time = 0;
  private water: THREE.InstancedMesh;
  private rim: THREE.InstancedMesh;
  private rings: THREE.InstancedMesh;
  private ringList: Ring[] = [];
  /** W104: drops thrown by a step into a puddle */
  private drops = new SplashDrops();
  private static readonly NOWHERE = { position: { x: 0, z: 0 } };
  private uniforms: Record<string, THREE.IUniform>;
  private skyLinked = false;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private v = new THREE.Vector3();
  private sc = new THREE.Vector3();
  private col = new THREE.Color();

  constructor(search = '') {
    this.off = new URLSearchParams(search).get('puddles') === '0';
    this.group.name = 'pd-puddles'; // draw-budget: Group[pd…] → WORLD
    const disc = new THREE.CircleGeometry(1, 20);
    disc.rotateX(-Math.PI / 2);
    this.uniforms = THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        skyTop: { value: new THREE.Color(0x5aa0e8) },
        skyMid: { value: new THREE.Color(0xa8c8e8) },
        sunDir: { value: new THREE.Vector3(0.3, 0.8, 0.2) },
        sunColor: { value: new THREE.Color(0xffe8b0) },
        deep: { value: new THREE.Color(0x221c15) }, // muddy road water, seen from above
        opacity: { value: 0.9 },
        time: { value: 0 },
      },
    ]);
    const wm = new THREE.ShaderMaterial({ vertexShader: WATER_VS, fragmentShader: WATER_FS, uniforms: this.uniforms, transparent: true, depthWrite: false, fog: true, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    this.water = new THREE.InstancedMesh(disc, wm, PUDDLE_DRAW.max);
    const rm = new THREE.MeshBasicMaterial({ color: 0x2b2118, map: rimTexture(), transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.rim = new THREE.InstancedMesh(disc, rm, PUDDLE_DRAW.max);
    const ring = new THREE.RingGeometry(0.86, 1, 20);
    ring.rotateX(-Math.PI / 2);
    const ringM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending });
    this.rings = new THREE.InstancedMesh(ring, ringM, PUDDLE_DRAW.ringsMax);
    this.rings.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(PUDDLE_DRAW.ringsMax * 3), 3);
    for (const im of [this.water, this.rim, this.rings]) {
      im.count = 0;
      im.frustumCulled = false;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    }
    this.rim.renderOrder = 1;
    this.water.renderOrder = 2;
    this.rings.renderOrder = 3;
    this.group.add(this.rim, this.water, this.rings, this.drops.points);
    (window as unknown as { __tfPuddles: unknown }).__tfPuddles = { stats: this.stats, setWet: (w: number) => { this.wet = Math.max(0, Math.min(1, w)); } };
  }

  /** Share the sky dome's colour + sun uniforms (found once in the scene). */
  private linkSky(scene: THREE.Object3D): void {
    if (this.skyLinked) return;
    scene.traverse((o) => {
      const u = ((o as THREE.Mesh).material as THREE.ShaderMaterial | undefined)?.uniforms;
      if (!this.skyLinked && u?.topColor && u.midColor && u.sunDir && u.sunColor) {
        this.uniforms.skyTop = u.topColor;
        this.uniforms.skyMid = u.midColor;
        this.uniforms.sunDir = u.sunDir;
        this.uniforms.sunColor = u.sunColor;
        (this.water.material as THREE.ShaderMaterial).uniforms = this.uniforms;
        this.skyLinked = true;
      }
    });
  }

  update(game: Game, camera: THREE.Camera, dt: number, scene?: THREE.Object3D, terrain?: THREE.Mesh | null): void {
    const st = game.state;
    const c2 = this.off ? null : roadsideCtx(game);
    // v2: the road puddles; W105 v1 (the family world): the hollows round the camp and in the villages, off placed builds
    const key = this.off ? 'none' : c2 ? `2|${st.seed}|${st.mapId}` : `1|${st.seed}|${st.mapId}|${st.villages.map((v) => v.id).join()}|${st.builds.length}`;
    if (key !== this.built) {
      this.built = key;
      if (this.off) this.sites = [];
      else if (c2) this.sites = puddleSites(c2);
      else {
        const builds = st.builds;
        const c1 = createHeightContext(st.seed, st.mapId, 1), vs = st.villages.map((v) => ({ id: v.id, x: v.center.x, z: v.center.z, r: v.radius }));
        this.sites = puddleSitesV1(c1, st.seed, vs, new URLSearchParams(location.search).get('paths') === '0' ? [] : v1Paths(c1, st.seed, vs)) // W106: + in the footpath ruts
          .filter((p) => !builds.some((b) => Math.abs(b.x - p.x) < 2.5 + p.ra && Math.abs(b.z - p.z) < 2.5 + p.ra));
      }
      this.stats.sites = this.sites.length;
    }
    this.group.visible = !this.off;
    if (this.off) { wetFeet.puddles.length = 0; wetFeet.splashes.length = 0; return; }
    const v1 = !c2;
    if (scene) this.linkSky(scene);
    const step = Math.max(0, Math.min(0.25, dt));
    this.time += step;
    (this.uniforms.time as THREE.IUniform<number>).value = this.time;
    this.wet = wetnessStep(this.wet, st.weather, step);
    this.stats.wet = +this.wet.toFixed(3);
    this.stats.weather = st.weather;
    const cam = camera.position;
    let n = 0;
    const raining = st.weather === 'rain' || st.weather === 'storm';
    const sample: { x: number; z: number; fill: number; yaw: number }[] = [];
    const near: { p: PuddleSite; a: number; c: number; y: number; d: number }[] = [];
    if (this.wet > 0) {
      for (const p of this.sites) {
        const dx = p.x - cam.x, dz = p.z - cam.z;
        if (Math.abs(dx) > PUDDLE_DRAW.nearM || Math.abs(dz) > PUDDLE_DRAW.nearM) continue;
        const d = Math.hypot(dx, dz);
        if (d > PUDDLE_DRAW.nearM) continue;
        const f = puddleFill(p.t, this.wet);
        if (f <= 0.02) continue;
        const s = puddleSize(p, f);
        const gy = v1 ? game.heightAt(p.x, p.z) + groundFix(terrain, game.heightAt, p.x, p.z) : p.y; // W105: the drawn v1 ground
        near.push({ p, a: s.a, c: s.c, y: gy + PUDDLE.depthM * (0.4 + 0.6 * f), d });
        if (sample.length < 12) sample.push({ x: Math.round(p.x * 10) / 10, z: Math.round(p.z * 10) / 10, fill: +f.toFixed(2), yaw: +p.yaw.toFixed(3) });
      }
      near.sort((a, b) => a.d - b.d);
    }
    for (const e of near) {
      if (n >= PUDDLE_DRAW.max) break;
      this.q.setFromAxisAngle(this.v.set(0, 1, 0), e.p.yaw);
      this.m.compose(this.v.set(e.p.x, e.y, e.p.z), this.q, this.sc.set(e.c * 1.3, 1, e.a * 1.3)); // OVER 1.3: room for the lobes
      this.water.setMatrixAt(n, this.m);
      this.m.compose(this.v.set(e.p.x, e.y - 0.008, e.p.z), this.q, this.sc.set(e.c * 1.3 + 0.12, 1, e.a * 1.25 + 0.12));
      this.rim.setMatrixAt(n, this.m);
      n++;
    }
    // W104: the puddles as drawn (the print layer splashes and soaks feet in these)
    wetFeet.puddles.length = 0;
    for (let k = 0; k < n; k++) { const e = near[k]!; wetFeet.puddles.push({ x: e.p.x, z: e.p.z, y: e.y, a: e.a, c: e.c, yaw: e.p.yaw }); }
    for (const sp of wetFeet.splashes.splice(0)) {
      this.drops.burst(sp.x, sp.y, sp.z, sp.drops);
      // the foot's own ring, wider than a raindrop's, plus a second one a moment later
      this.ringList.push({ i: -1, x: sp.x, z: sp.z, y: sp.y + 0.005, age: 0, size: 0.45 + sp.drops * 0.03 }, { i: -1, x: sp.x, z: sp.z, y: sp.y + 0.005, age: -0.15, size: 0.3 + sp.drops * 0.02 });
      this.stats.splashes++;
    }
    this.drops.update(PuddlesView.NOWHERE, Number.NaN, 0, step);
    this.stats.drops = this.drops.stats.live;
    this.water.count = this.rim.count = n;
    this.water.visible = this.rim.visible = n > 0; // dry weather: no draw calls
    this.water.instanceMatrix.needsUpdate = this.rim.instanceMatrix.needsUpdate = true;
    this.stats.shown = n;
    this.stats.sample = sample;
    this.updateRings(raining ? near.filter((e) => e.d < PUDDLE_DRAW.ringsNearM) : [], step, st.weather === 'storm');
  }

  /** Raindrop rings: each near puddle keeps a few rings going at random spots inside it. */
  private updateRings(near: { p: PuddleSite; a: number; c: number; y: number }[], dt: number, storm: boolean): void {
    const life = PUDDLE_DRAW.ringLifeS * (storm ? 0.8 : 1);
    for (const r of this.ringList) r.age += dt;
    this.ringList = this.ringList.filter((r) => r.age < life);
    const per = PUDDLE_DRAW.ringsPerPuddle * (storm ? 2 : 1);
    near.forEach((e, i) => {
      let have = 0;
      for (const r of this.ringList) if (r.i === i) have++;
      for (; have < per && this.ringList.length < PUDDLE_DRAW.ringsMax; have++) {
        const ang = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random()) * 0.8;
        const lx = Math.cos(ang) * rr * e.c, lz = Math.sin(ang) * rr * e.a;
        const cy = Math.cos(e.p.yaw), sy = Math.sin(e.p.yaw);
        this.ringList.push({ i, x: e.p.x + lx * cy + lz * sy, z: e.p.z - lx * sy + lz * cy, y: e.y + 0.004, age: -Math.random() * life, size: 0.16 + Math.random() * 0.2 });
      }
    });
    let n = 0;
    for (const r of this.ringList) {
      if (r.age < 0) continue;
      const k = r.age / life;
      const s = 0.02 + r.size * k;
      this.m.compose(this.v.set(r.x, r.y, r.z), this.q.identity(), this.sc.set(s, 1, s));
      this.rings.setMatrixAt(n, this.m);
      this.rings.setColorAt(n, this.col.setScalar(1 - k));
      n++;
    }
    this.rings.count = n;
    this.rings.visible = n > 0;
    this.rings.instanceMatrix.needsUpdate = true;
    if (this.rings.instanceColor) this.rings.instanceColor.needsUpdate = true;
    this.stats.rings = n;
  }
}
