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

  uniform float uRain;
  uniform float uLen;
  uniform vec2 uLean;
  varying float vAlpha;
  void main() {
    float spd = 0.85 + 0.3 * aOff.w;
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

    uRain: { value: 0 },
    uLen: { value: 1.2 },
    uLean: { value: new THREE.Vector2() },
    uTint: { value: new THREE.Color(0xd8e4f4) },
    uDay: fx.day,
  };
  private lightningT = 99;
  private front: WeatherEnvelope = {rain:0,cloud:0,fog:0,wind:0};

  get cloudCover() { return this.front.cloud; }
  get fogCover() { return this.front.fog; }
  get windCover() { return this.front.wind; }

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

    // Seven colour bands, one mesh / draw call. Vertex colours avoid seven materials.
    const rainbowGeo = new THREE.TorusGeometry(45, 1.1, 12, 80, Math.PI);
    const pos=rainbowGeo.getAttribute('position');
    const cols=new Float32Array(pos.count*3);
    const bands=[0xe85c52,0xef9d51,0xf0d56a,0x82c97b,0x75b8e7,0x858cda,0xb783cb].map(c=>new THREE.Color(c));
    for(let i=0;i<pos.count;i++){
      const radial=Math.hypot(pos.getX(i),pos.getY(i));
      const k=Math.min(6,Math.max(0,Math.floor((46.1-radial)/2.2*7)));
      const c=bands[k]!;
      cols.set([c.r,c.g,c.b],i*3);
    }
    rainbowGeo.setAttribute('color',new THREE.BufferAttribute(cols,3));
    const rainbowMat=new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:0,side:THREE.DoubleSide,depthWrite:false});
    this.rainbow=new THREE.Mesh(rainbowGeo,rainbowMat);
    this.rainbow.visible = false;
    this.group.add(this.rain, this.rainbow);
  }

  update(dt: number, weather: string, cam: THREE.Vector3, wind: number, rainbowT = 0, streaks = 520, sunPosition?: THREE.Vector3, local?: Readonly<WeatherEnvelope>) {
    stepWeatherEnvelope(this.front, weather, dt, local);
    fx.rain.value = this.front.rain;
    // G167: soak fast, dry slow; fog leaves dew; see wetness-model.ts
    fx.wet.value = wetApproach(fx.wet.value, Math.max(this.front.rain, rainWetTarget(weather) * (weather === 'fog' ? this.front.fog : this.front.rain)), dt);
    this.lightningT += dt;
    fx.flash.value = this.flash;
    this.rain.visible = fx.rain.value > 0.02 && streaks > 0;
    this.rainbow.visible = rainbowT > 0.5 && fx.day.value > .18 && this.front.cloud < .85;
    if (this.rainbow.visible) {
      const dx=sunPosition?cam.x-sunPosition.x:20,dz=sunPosition?cam.z-sunPosition.z:-30;
      const d=Math.max(.001,Math.hypot(dx,dz));
      this.rainbow.position.set(cam.x+dx/d*85,cam.y-8,cam.z+dz/d*85);
      this.rainbow.rotation.set(0,Math.atan2(dx,dz),0);
      (this.rainbow.material as THREE.MeshBasicMaterial).opacity = Math.min(.5,rainbowT/30)*fx.day.value*(1-this.front.cloud);
    }
    if (this.rain.visible) {
      const u = this.rainU;
      u.uCam.value.copy(cam);
      // Integrated fall distance, independent of changes in speed.
      // 280m would not preserve arbitrary per-drop speed phases, so do not wrap it.
      u.uTime.value += Math.max(0,dt) * (20 + 10 * this.front.wind);
      u.uRain.value = this.front.rain;
      const lean = (0.12 + Math.max(0, wind) * 0.35 + .25 * this.front.wind) * windU.str.value * 1.6;
      u.uLean.value.set(windU.dir.value.x * lean, windU.dir.value.y * lean);
      u.uLen.value = 1.3 + .6 * this.front.wind;
      (this.rain.geometry as THREE.InstancedBufferGeometry).instanceCount = Math.min(MAX_STREAKS, streaks);
    }
  }
}
