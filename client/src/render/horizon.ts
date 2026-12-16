/**
 * GFX-HORIZON (LIVEOPS; rules in horizon-model.ts): the distant country round a v2 Moontrail world. Three bands of
 * hills and mountains (RINGS: 1150 / 1310 / 1480 m) follow the camera like a sky layer, so they stay on the horizon
 * wherever the family walks. Each band is one unlit mesh (3 draws): its ridge line from ridgeHeight (higher toward the
 * Ridge, snow on the far crests), its flanks shaded by the ridge line's own slope, darkened at night, and mixed into the
 * scene's fog colour by hazeAt (the further band, the paler; more at the foot; fog and rain swallow them). The terrain
 * in front hides their feet by depth. None on Low graphics or battery saver; ?horizon=0 off.
 */
import * as THREE from 'three';
import type { Game } from '@shared/types.ts';
import { AIR_BLUE, AIR_SHARE, HORIZON, RINGS, horizonOn, ridgeAngle, ridgeHeight } from './horizon-model.ts';
import { fx } from './fx.ts';
import { v1HorizonOn, v1RidgeAngle } from '@shared/world/v1-horizon.ts'; // ==== WORLD ==== W119 V1-HORIZON

const SNOW: readonly [number, number, number] = [0.78, 0.8, 0.84];

const VERT = /* glsl */ `
attribute vec3 color;
attribute float aV;
attribute vec2 aOut;
attribute float aSnow;
uniform vec3 uSun;
varying vec3 vCol;
varying float vV;
varying float vK;
varying float vWarm;
void main() {
  vCol = color;
  vV = aV;
  // H2 (horizon-model sunOnBand): front light / backlight and the warm low sun, alpenglow on the snow
  float day = clamp(uSun.y * 6.0 + 0.45, 0.0, 1.0);
  vec2 sh = normalize(uSun.xz + vec2(1e-4, 0.0));
  float facing = -dot(sh, aOut);
  float low = max(0.0, 1.0 - max(0.0, uSun.y) * 3.2) * day;
  vK = 1.0 + 0.25 * max(0.0, facing) * day - 0.3 * max(0.0, -facing) * low;
  vWarm = min(1.0, low * max(0.0, facing) * mix(0.6, 1.0, aSnow));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const FRAG = /* glsl */ `
uniform vec3 uFog;
uniform float uHaze;
uniform float uWx;
uniform float uFar;
uniform float uDay;
varying vec3 vCol;
varying float vV;
varying float vK;
varying float vWarm;
void main() {
  // night: the hills go dark before the sky does; then aerial perspective (horizon-model hazeAt)
  vec3 c = vCol * (0.12 + 0.88 * uDay) * vK;
  c *= mix(vec3(1.0), vec3(1.35, 1.0, 0.72), vWarm);
  float h = uHaze + 0.22 * (1.0 - clamp(vV, 0.0, 1.0));
  h = min(1.0, h + (1.0 - h) * uWx * (0.75 + 0.25 * uFar));
  // warm light carries through a little of the haze too (the air glows at dusk)
  gl_FragColor = vec4(mix(c, uFog, h * (1.0 - 0.25 * vWarm)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** One band: columns round the circle, 4 rows (foot, mid, shoulder, crest). */
export function ringGeometry(seed: number, ring: number, ridgeAng: number): THREE.BufferGeometry {
  const r = RINGS[ring]!;
  const N = HORIZON.segments;
  const pos: number[] = [], col: number[] = [], vv: number[] = [], out: number[] = [], sn: number[] = [], idx: number[] = [];
  const rows = [0, 0.5, 0.82, 1];
  const hs: number[] = [];
  for (let i = 0; i < N; i++) hs.push(ridgeHeight(seed, ring, (i / N) * Math.PI * 2, ridgeAng));
  for (let i = 0; i <= N; i++) {
    const ang = (i / N) * Math.PI * 2;
    const h = hs[i % N]!;
    // flank light: the ridge line's own slope, lit from the south-east, plus a little per-column variation (gullies)
    const slope = (hs[(i + 1) % N]! - hs[(i - 1 + N) % N]!) / ((2 * Math.PI * 2 * r.radius) / N);
    const light = Math.max(0.55, Math.min(1.3, 0.92 + slope * 2.2 * Math.cos(ang - 2.4)));
    const k = light * (0.9 + 0.2 * Math.abs(Math.sin(i * 12.9898) * 43758.5453 % 1));
    const sx = Math.sin(ang) * r.radius, sz = Math.cos(ang) * r.radius;
    for (const f of rows) {
      const y = f === 0 ? HORIZON.foot : h * f;
      pos.push(sx, y, sz);
      const snow = y > r.snowAbove;
      const c = snow ? SNOW : r.color;
      const kk = snow ? 0.85 + 0.15 * light : k * (0.75 + 0.25 * f);
      col.push(c[0] * kk, c[1] * kk, c[2] * kk);
      vv.push(f);
      out.push(Math.sin(ang), Math.cos(ang));
      sn.push(snow ? 1 : 0);
    }
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < rows.length - 1; j++) {
    const a = i * rows.length + j, b = a + rows.length;
    // seen from inside the ring (the camera is at its centre)
    idx.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aV', new THREE.Float32BufferAttribute(vv, 1));
  g.setAttribute('aOut', new THREE.Float32BufferAttribute(out, 2));
  g.setAttribute('aSnow', new THREE.Float32BufferAttribute(sn, 1));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

export class Horizon {
  /** For specs (window.__tfHorizon). */
  readonly info = { on: true, visible: false, rings: 0, hidden: false, ridgeAng: 0 };
  private readonly root = new THREE.Group();
  private readonly mats: THREE.ShaderMaterial[] = [];
  private key = '';
  private readonly scene: THREE.Scene;
  /** H2: unit direction to the sun, from the scene's shadow-casting sun light (read only). */
  private readonly sunDir = { value: new THREE.Vector3(0.3, 0.8, 0.5).normalize() };
  private sun: THREE.DirectionalLight | null = null;

  constructor(scene: THREE.Scene, search: string) {
    this.scene = scene;
    this.info.on = horizonOn(search);
    this.root.name = 'tf-horizon';
    if (!this.info.on) return;
    RINGS.forEach((r, i) => {
      this.mats.push(new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        uniforms: { uSun: this.sunDir, uFog: { value: new THREE.Color(0.7, 0.78, 0.86) }, uHaze: { value: r.haze }, uWx: { value: 0 }, uFar: { value: i / (RINGS.length - 1) }, uDay: fx.day },
        side: THREE.DoubleSide,
        fog: false,
      }));
    });
    scene.add(this.root);
    (window as unknown as { __tfHorizon?: unknown }).__tfHorizon = this.info;
  }

  update(game: Game, cam: THREE.Vector3): void {
    if (!this.info.on) return;
    const st = game.state;
    const key = `${st.seed}|${st.mapId}|${st.worldV ?? 1}`;
    if (key !== this.key) {
      this.key = key;
      for (const c of [...this.root.children]) { this.root.remove(c); (c as THREE.Mesh).geometry.dispose(); }
      this.info.rings = 0;
      if ((st.worldV === 2 && st.mapId === 'moontrail') || v1HorizonOn(st)) { // ==== WORLD ==== W119: the family (v1) world too
        const camp = st.camp;
        const ra = st.worldV === 2 ? ridgeAngle(camp) : v1RidgeAngle(st, (x, z) => game.heightAt(x, z)); // ==== WORLD ==== W119: v1 high side = where its land rises
        this.info.ridgeAng = ra;
        RINGS.forEach((_, i) => {
          const m = new THREE.Mesh(ringGeometry(st.seed, i, ra), this.mats[i]!);
          m.name = `tf-horizon-${i}`;
          m.frustumCulled = false; // it surrounds the camera
          m.raycast = () => undefined;
          // after the sky dome (900 m, nearer, opaque, writes no depth: drawn later it would paint over the bands);
          // the land in front, drawn earlier with depth, still hides their feet
          m.renderOrder = 1;
          this.root.add(m);
        });
        this.info.rings = RINGS.length;
      }
    }
    const show = this.info.rings > 0 && !st.batterySaver && st.quality !== 'low' && !this.info.hidden;
    this.root.visible = show;
    this.info.visible = show;
    if (!show) return;
    this.root.position.set(cam.x, 0, cam.z);
    if (!this.sun) {
      this.scene.traverse((o) => { if (!this.sun && (o as THREE.DirectionalLight).isDirectionalLight && o.castShadow) this.sun = o as THREE.DirectionalLight; });
    }
    if (this.sun) this.sunDir.value.copy(this.sun.position).sub(this.sun.target.position).normalize();
    const fog = this.scene.fog as THREE.FogExp2 | THREE.Fog | null;
    const wx = st.weather === 'fog' ? 1 : st.weather === 'storm' ? 0.75 : st.weather === 'rain' ? 0.55 : 0;
    for (const m of this.mats) {
      // the haze colour: the scene's fog colour leaning to air blue, dimmed with the day like the sky
      const c = m.uniforms.uFog!.value as THREE.Color;
      if (fog) c.copy(fog.color);
      const k = AIR_SHARE * (0.25 + 0.75 * fx.day.value);
      c.setRGB(c.r + (AIR_BLUE[0] - c.r) * k, c.g + (AIR_BLUE[1] - c.g) * k, c.b + (AIR_BLUE[2] - c.b) * k);
      m.uniforms.uWx!.value = wx;
    }
  }
}
