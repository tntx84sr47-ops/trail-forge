/**
 * GFX-SNOWFALL (LIVEOPS, see snowfall-model.ts): above the snowline rain falls as snow. One instanced draw of soft round flakes
 * in a box around the camera (the same wrap trick as the rain streaks of render/weather.ts), visible only while it rains or
 * storms and the camera is near or above the line; the rain streaks are thinned by the same share (weather.ts is not edited:
 * its rain uniform is scaled right after WeatherFx.update). ?snowfall=0 off.
 */
import * as THREE from 'three';
import { fx } from './fx.ts';
import { windU } from './wind.ts';
import { snowUniform } from './snowline.ts';
import { driftSpeed, fallSpeed, flakeCount, MAX_FLAKES, rainLeft, snowAmount, snowfallOn, snowShare } from './snowfall-model.ts';

const BOX = new THREE.Vector3(16, 10, 16);

const VERT = /* glsl */ `
  attribute vec4 aOff;
  uniform vec3 uCam;
  uniform vec3 uBox;
  uniform float uTime;
  uniform float uFall;
  uniform vec2 uDrift;
  uniform float uAmount;
  varying float vAlpha;
  varying vec2 vUv;
  void main() {
    float ph = aOff.w * 6.2831;
    float t = uTime;
    vec3 q = aOff.xyz * uBox + vec3(uDrift.x * t, -uFall * (0.8 + 0.4 * aOff.y) * t, uDrift.y * t);
    vec3 p;
    p.x = uCam.x + mod(q.x - uCam.x, uBox.x) - uBox.x * 0.5;
    p.z = uCam.z + mod(q.z - uCam.z, uBox.z) - uBox.z * 0.5;
    p.y = uCam.y - 4.0 + mod(q.y, uBox.y);
    p.x += sin(t * 1.3 + ph) * 0.35;
    p.z += cos(t * 1.1 + ph * 1.7) * 0.3;
    float d = length(cameraPosition - p);
    vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    float s = 0.06 + 0.05 * aOff.y + 0.006 * d; // flakes clump: 6–11 cm reads on a phone, real single crystals would be 2–3 px
    vec3 wp = p + (right * position.x + up * position.y) * s;
    float vis = step(aOff.w, uAmount);
    float fade = (1.0 - smoothstep(uBox.x * 0.3, uBox.x * 0.5, d)) * smoothstep(0.5, 1.5, d);
    vAlpha = vis * fade;
    vUv = position.xy;
    gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
  }
`;
const FRAG = /* glsl */ `
  uniform float uDay;
  varying float vAlpha;
  varying vec2 vUv;
  void main() {
    float r = length(vUv);
    if (vAlpha < 0.01 || r > 0.5) discard;
    gl_FragColor = vec4(vec3(0.96, 0.97, 1.0) * mix(0.45, 1.0, uDay), vAlpha * (1.0 - smoothstep(0.3, 0.5, r)) * 0.95);
  }
`;

export class Snowfall {
  readonly mesh: THREE.Mesh;
  private on: boolean;
  private u = {
    uCam: { value: new THREE.Vector3() },
    uBox: { value: BOX },
    uTime: { value: 0 },
    uFall: { value: 1.25 },
    uDrift: { value: new THREE.Vector2() },
    uAmount: { value: 0 },
    uDay: fx.day,
  };
  /** Last frame, for specs (window.__tfSnowfall). */
  readonly last = { share: 0, amount: 0, flakes: 0, rainLeft: 0 };

  constructor(scene: THREE.Scene, search: string) {
    this.on = snowfallOn(search);
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, -0.5, 0.5, 0, 0.5, 0.5, 0], 3));
    geo.setIndex([0, 1, 2, 2, 1, 3]);
    const off = new Float32Array(MAX_FLAKES * 4);
    let seed = 20261214;
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < off.length; i++) off[i] = rnd();
    geo.setAttribute('aOff', new THREE.InstancedBufferAttribute(off, 4));
    geo.instanceCount = 0;
    const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.u, transparent: true, depthWrite: false, fog: false });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.name = 'tf-snowfall';
    this.mesh.visible = false;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 8;
    if (this.on) {
      scene.add(this.mesh);
      (window as unknown as { __tfSnowfall?: unknown }).__tfSnowfall = this.last;
    }
  }

  /** Call right after WeatherFx.update: takes the snow's share of the rain where the player stands; flakes fill a box around the camera. */
  update(rain: THREE.Mesh, weather: string, player: THREE.Vector3, cam: THREE.Vector3, wind: number, streaks: number): void {
    if (!this.on) return;
    const share = rain.visible ? snowShare(player.y, snowUniform.value.x) : 0;
    const ru = (rain.material as THREE.ShaderMaterial).uniforms?.uRain;
    const pre = ru ? Number(ru.value) || 0 : 0;
    const n = flakeCount(streaks, share);
    this.last.share = share;
    this.last.amount = snowAmount(pre, share);
    this.last.flakes = n;
    this.mesh.visible = n > 0 && this.last.amount > 0.01;
    if (ru && share > 0) ru.value = rainLeft(pre, share);
    if (share > 0.98) rain.visible = false;
    this.last.rainLeft = rain.visible && ru ? Number(ru.value) : 0;
    if (!this.mesh.visible) return;
    const u = this.u;
    u.uCam.value.copy(cam);
    u.uTime.value = fx.time.value;
    u.uFall.value = fallSpeed(weather);
    const d = driftSpeed(weather, wind);
    u.uDrift.value.set(windU.dir.value.x * d, windU.dir.value.y * d);
    u.uAmount.value = this.last.amount;
    (this.mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = n;
  }
}
