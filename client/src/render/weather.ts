import * as THREE from 'three';
import { fx } from './fx.ts';
import { windU } from './wind.ts';
import { lightningEnvelope } from './lightning-model.ts';
import { rainWetTarget, wetApproach } from './wetness-model.ts';
import { gfx } from './quality.ts';
import { syncPhoneAtmo } from './phone-atmo.ts';
import { flowShare } from './phone-flow-share.ts';
import { syncPhoneLandwet } from './phone-landwet.ts';
import { syncPhoneWet, wetU } from './phone-wet.ts';
import type { Weather as AtmoWeather } from './phone-atmo-model.ts';

export { lightningEnvelope } from './lightning-model.ts';

const MAX_STREAKS = 1400;
const MAX_SPLASH = 40;
const MAX_PUDDLE = 12;
const BOX = new THREE.Vector3(20, 14, 20);
const RAIN_VERT = /* glsl */ `
  attribute vec4 aOff;
  uniform vec3 uCam;
  uniform vec3 uBox;
  uniform float uTime;
  uniform float uSpeed;
  uniform float uRain;
  uniform float uLen;
  uniform vec2 uLean;
  uniform float uNear;
  varying float vAlpha;
  void main() {
    float spd = uSpeed * (0.85 + 0.3 * aOff.w);
    vec3 base = aOff.xyz * uBox;
    vec3 p;
    p.x = uCam.x + mod(base.x - uCam.x, uBox.x) - uBox.x * 0.5;
    p.z = uCam.z + mod(base.z - uCam.z, uBox.z) - uBox.z * 0.5;
    p.y = uCam.y - 4.0 + mod(base.y - uTime * spd, uBox.y);
    vec3 axis = normalize(vec3(uLean.x, -1.0, uLean.y));
    vec3 toCam = cameraPosition - p;
    float d = length(toCam);
    vec3 right = normalize(cross(axis, toCam));
    float w = 0.011 + 0.0032 * d + uNear * 0.005 * (1.0 - smoothstep(5.0, 12.0, d));
    vec3 wp = p - axis * (position.y * uLen) + right * position.x * w;
    float vis = step(aOff.w, uRain);
    float fadeFar = 1.0 - smoothstep(uBox.x * 0.2, uBox.x * 0.5, d);
    float fadeNear = mix(smoothstep(1.5, 4.0, d), 1.0, uNear);
    float fade = fadeFar * fadeNear;
    vAlpha = vis * fade * (1.0 - position.y * 0.85);
    gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
  }
`;
const RAIN_FRAG = /* glsl */ `
  uniform vec3 uTint;
  uniform float uDay;
  varying float vAlpha;
  void main() {
    if (vAlpha < 0.01) discard;
    gl_FragColor = vec4(uTint * mix(0.5, 1.0, uDay), vAlpha * 0.55);
  }
`;

const SPLASH_VERT = /* glsl */ `
  attribute vec4 aOff;
  uniform vec3 uCam;
  uniform float uTime;
  uniform float uRain;
  varying float vAlpha;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    float life = fract(uTime * 1.55 + aOff.w);
    vec3 p = vec3(uCam.x + aOff.x, uCam.y - 0.96, uCam.z + aOff.z);
    float rad = 0.06 + life * 0.32;
    vec3 wp = p + vec3(position.x * rad, 0.0, position.z * rad);
    vAlpha = (1.0 - life) * uRain;
    gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
  }
`;
const SPLASH_FRAG = /* glsl */ `
  varying float vAlpha;
  varying vec2 vUv;
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    float ring = smoothstep(0.55, 0.72, r) * (1.0 - smoothstep(0.82, 1.0, r));
    float a = ring * 0.55 * vAlpha;
    if (a < 0.02) discard;
    gl_FragColor = vec4(0.78, 0.86, 0.92, a);
  }
`;
const PUDDLE_VERT = /* glsl */ `
  attribute vec4 aOff;
  uniform vec3 uCam;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec3 p = vec3(uCam.x + aOff.x, uCam.y - 0.96, uCam.z + aOff.z);
    vec3 wp = p + vec3(position.x * aOff.y, 0.0, position.z * aOff.y * 0.72);
    gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
  }
`;
const PUDDLE_FRAG = /* glsl */ `
  uniform float uWet;
  uniform float uTime;
  uniform vec2 uWind;
  uniform sampler2D uReflect;
  uniform float uReflOn;
  uniform vec2 uView;
  uniform float uDay;
  varying vec2 vUv;
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0) discard;
    float edge = smoothstep(1.0, 0.62, r);
    float ripple = sin(r * 16.0 - uTime * 2.8 + dot(p, uWind) * 3.0) * 0.07;
    vec3 mud = vec3(0.10, 0.14, 0.13) * (0.88 + ripple);
    vec2 suv = gl_FragCoord.xy / max(uView, vec2(1.0)) + p * 0.04;
    vec3 sky = vec3(0.38, 0.50, 0.58) * (0.45 + 0.55 * uDay);
    if (uReflOn > 0.5) {
      vec4 rp = texture2D(uReflect, clamp(suv, 0.001, 0.999));
      sky = mix(sky, pow(max(rp.rgb, vec3(0.0)), vec3(2.2)), 0.78 * rp.a);
    }
    float fres = pow(max(0.0, 1.0 - r), 2.4);
    vec3 col = mix(mud, sky, fres * 0.82);
    float drip = sin(r * 28.0 - uTime * 7.5) * (1.0 - smoothstep(0.15, 0.55, r));
    col += vec3(0.12, 0.16, 0.18) * max(0.0, drip) * 0.35 * uWet;
    float spec = pow(max(0.0, 1.0 - r), 3.4) * 0.42;
    gl_FragColor = vec4(col + spec, 0.58 * edge * uWet);
  }
`;

export class WeatherFx {
  readonly rain: THREE.Mesh;
  readonly rainbow: THREE.Mesh;
  readonly splash: THREE.Mesh;
  readonly puddles: THREE.Mesh;
  readonly group = new THREE.Group();
  private rainU = {
    uCam: { value: new THREE.Vector3() },
    uBox: { value: BOX },
    uTime: { value: 0 },
    uSpeed: { value: 16 },
    uRain: { value: 0 },
    uLen: { value: 1.2 },
    uLean: { value: new THREE.Vector2() },
    uTint: { value: new THREE.Color(0xd8e4f4) },
    uDay: fx.day,
    uNear: wetU.near,
  };
  private splashU = {
    uCam: { value: new THREE.Vector3() },
    uTime: fx.time,
    uRain: wetU.near,
  };
  private puddleU = {
    uCam: { value: new THREE.Vector3() },
    uWet: wetU.wet,
    uTime: fx.time,
    uWind: windU.dir,
    uReflect: flowShare.reflectMap,
    uReflOn: flowShare.reflOn,
    uView: flowShare.viewSize,
    uDay: fx.day,
  };
  private lightningT = 99;

  /** Start a lightning flash now (call from the game's `lightning` fx event, the same one the thunder sound uses). */
  strike() {
    this.lightningT = 0;
  }

  /** 0..1 current flash brightness. */
  get flash() {
    return lightningEnvelope(this.lightningT);
  }

  constructor(_legacyCount = 0) {
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, -0.5, 1, 0, 0.5, 1, 0], 3));
    geo.setIndex([0, 1, 2, 2, 1, 3]);
    const off = new Float32Array(MAX_STREAKS * 4);
    let seed = 20240607;
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < off.length; i++) off[i] = rnd();
    geo.setAttribute('aOff', new THREE.InstancedBufferAttribute(off, 4));
    geo.instanceCount = 0;
    const mat = new THREE.ShaderMaterial({
      vertexShader: RAIN_VERT,
      fragmentShader: RAIN_FRAG,
      uniforms: this.rainU,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    this.rain = new THREE.Mesh(geo, mat);
    this.rain.visible = false;
    this.rain.frustumCulled = false;
    this.rain.renderOrder = 8;

    // Simple rainbow torus arc (post-storm)
    const rainbowGeo = new THREE.TorusGeometry(28, 0.35, 8, 48, Math.PI);
    const rainbowMat = new THREE.MeshBasicMaterial({
      color: 0xffcc88,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.rainbow = new THREE.Mesh(rainbowGeo, rainbowMat);
    this.rainbow.rotation.x = Math.PI / 2.4;
    this.rainbow.visible = false;

    const ringPos = new THREE.BufferAttribute(new Float32Array([-0.5, 0, -0.5, 0.5, 0, -0.5, -0.5, 0, 0.5, 0.5, 0, 0.5]), 3);
    const ringUv = new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), 2);
    const mkRing = (offs: Float32Array) => {
      const g = new THREE.InstancedBufferGeometry();
      g.setIndex([0, 1, 2, 2, 1, 3]);
      g.setAttribute('position', ringPos);
      g.setAttribute('uv', ringUv);
      g.setAttribute('aOff', new THREE.InstancedBufferAttribute(offs, 4));
      g.instanceCount = 0;
      return g;
    };
    seed = 20241213;
    const splashOff = new Float32Array(MAX_SPLASH * 4);
    for (let i = 0; i < MAX_SPLASH; i++) {
      splashOff[i * 4] = rnd() * 8 - 4;
      splashOff[i * 4 + 1] = 1;
      splashOff[i * 4 + 2] = rnd() * 8 - 4;
      splashOff[i * 4 + 3] = rnd();
    }
    const puddleOff = new Float32Array(MAX_PUDDLE * 4);
    for (let i = 0; i < MAX_PUDDLE; i++) {
      const ang = rnd() * Math.PI * 2;
      const rad = 2.4 + rnd() * 4.6;
      puddleOff[i * 4] = Math.cos(ang) * rad;
      puddleOff[i * 4 + 1] = 0.45 + rnd() * 0.7;
      puddleOff[i * 4 + 2] = Math.sin(ang) * rad;
      puddleOff[i * 4 + 3] = rnd();
    }
    this.splash = new THREE.Mesh(
      mkRing(splashOff),
      new THREE.ShaderMaterial({
        vertexShader: SPLASH_VERT,
        fragmentShader: SPLASH_FRAG,
        uniforms: this.splashU,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
      }),
    );
    this.splash.frustumCulled = false;
    this.splash.renderOrder = 7;
    this.splash.visible = false;

    this.puddles = new THREE.Mesh(
      mkRing(puddleOff),
      new THREE.ShaderMaterial({
        vertexShader: PUDDLE_VERT,
        fragmentShader: PUDDLE_FRAG,
        uniforms: this.puddleU,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
        fog: false,
      }),
    );
    this.puddles.frustumCulled = false;
    this.puddles.renderOrder = 6;
    this.puddles.visible = false;

    this.group.add(this.rain, this.rainbow, this.splash, this.puddles);
  }

  update(dt: number, weather: string, cam: THREE.Vector3, wind: number, rainbowT = 0, streaks = 520) {
    const search = typeof location !== 'undefined' ? location.search : '';
    syncPhoneWet(gfx.p.q, gfx.p.soft, search);
    syncPhoneLandwet(gfx.p.q, gfx.p.soft, search, { cam, flowOn: flowShare.on.value > 0.5 });
    this.lightningT += dt;
    fx.flash.value = this.flash;
    const w = (['clear', 'rain', 'storm', 'fog'].includes(weather) ? weather : 'clear') as AtmoWeather;
    const atmo = syncPhoneAtmo(gfx.p.q, gfx.p.soft, search, {
      weather: w,
      wet: fx.wet.value,
      rain: fx.rain.value,
      near: wetU.near.value,
      flash: fx.flash.value,
      windStr: windU.str.value,
      cam,
      group: this.group,
    }, dt);
    // Prefer ATMO smooth rain target; fall back to hard steps when ATMO off.
    const rainTarget = atmo.rainTarget;
    const rainLerp = atmo.density > 0.02 || atmo.mist > 0.02 ? 0.55 : 1.5;
    fx.rain.value += (rainTarget - fx.rain.value) * Math.min(1, dt * rainLerp);
    // G167: soak fast, dry slow; fog leaves dew; see wetness-model.ts
    fx.wet.value = wetApproach(fx.wet.value, rainWetTarget(weather), dt);
    this.rain.visible = fx.rain.value > 0.02 && streaks > 0;
    this.rainbow.visible = rainbowT > 0.5;
    this.rainbow.position.set(cam.x + 20, cam.y + 8, cam.z - 30);
    if (this.rainbow.visible) {
      (this.rainbow.material as THREE.MeshBasicMaterial).opacity = Math.min(0.45, rainbowT / 20);
    }
    if (this.rain.visible) {
      const u = this.rainU;
      u.uCam.value.copy(cam);
      u.uTime.value = fx.time.value;
      u.uSpeed.value = weather === 'storm' ? 30 : 20;
      u.uRain.value = Math.min(1, Math.max(atmo.density, fx.rain.value / 0.65) * (weather === 'storm' ? 1 : 0.85));
      const lean =
        (0.12 + Math.max(0, wind) * 0.35 + (weather === 'storm' ? 0.25 : 0)) *
        windU.str.value *
        1.6 *
        atmo.lean;
      u.uLean.value.set(windU.dir.value.x * lean, windU.dir.value.y * lean);
      u.uLen.value = weather === 'storm' ? 1.9 : 1.3;
      const count = Math.min(MAX_STREAKS, Math.round(streaks * Math.max(0.35, atmo.density || fx.rain.value)));
      (this.rain.geometry as THREE.InstancedBufferGeometry).instanceCount = count;
    }
    const near = wetU.near.value;
    const soaked = wetU.wet.value;
    const splashOn = near > 0.04;
    this.splash.visible = splashOn;
    if (splashOn) {
      this.splashU.uCam.value.copy(cam);
      (this.splash.geometry as THREE.InstancedBufferGeometry).instanceCount = Math.max(
        8,
        Math.round(MAX_SPLASH * Math.min(1, near)),
      );
    }
    const puddleOn = soaked > 0.12;
    this.puddles.visible = puddleOn;
    if (puddleOn) {
      this.puddleU.uCam.value.copy(cam);
      (this.puddles.geometry as THREE.InstancedBufferGeometry).instanceCount = MAX_PUDDLE;
    }
  }
}
