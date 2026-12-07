import * as THREE from 'three';
import { fx } from './fx.ts';
import { windU } from './wind.ts';
import { lightningEnvelope } from './lightning-model.ts';
import { rainWetTarget, wetApproach } from './wetness-model.ts';
import { stepWeatherEnvelope, type WeatherEnvelope } from './gfx/weather-envelope';

export { lightningEnvelope } from './lightning-model.ts';

const MAX_STREAKS = 1400;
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
    float w = 0.011 + 0.0032 * d;
    vec3 wp = p - axis * (position.y * uLen) + right * position.x * w;
    float vis = step(aOff.w, uRain);
    float fade = (1.0 - smoothstep(uBox.x * 0.2, uBox.x * 0.5, d)) * smoothstep(1.5, 4.0, d);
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

export class WeatherFx {
  readonly rain: THREE.Mesh;
  readonly rainbow: THREE.Mesh;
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
  };
  private lightningT = 99;
  private front: WeatherEnvelope = {rain:0,cloud:0,fog:0,wind:0};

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
    this.group.add(this.rain, this.rainbow);
  }

  update(dt: number, weather: string, cam: THREE.Vector3, wind: number, rainbowT = 0, streaks = 520) {
    stepWeatherEnvelope(this.front, weather, dt);
    fx.rain.value = this.front.rain;
    // G167: soak fast, dry slow; fog leaves dew; see wetness-model.ts
    fx.wet.value = wetApproach(fx.wet.value, rainWetTarget(weather), dt);
    this.lightningT += dt;
    fx.flash.value = this.flash;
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
      u.uSpeed.value = 20 + 10 * this.front.wind;
      u.uRain.value = this.front.rain;
      const lean = (0.12 + Math.max(0, wind) * 0.35 + .25 * this.front.wind) * windU.str.value * 1.6;
      u.uLean.value.set(windU.dir.value.x * lean, windU.dir.value.y * lean);
      u.uLen.value = 1.3 + .6 * this.front.wind;
      (this.rain.geometry as THREE.InstancedBufferGeometry).instanceCount = Math.min(MAX_STREAKS, streaks);
    }
  }
}
