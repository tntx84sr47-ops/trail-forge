import * as THREE from 'three';
import type { GameState } from '@shared/types.ts';
import { CRATERS, MARIA, MOON, type V3, illum, lightDir, moonAge, moonOff, phaseName } from './moon-model';

/**
 * GFX-MOON (LIVEOPS) — M1 phases over a 29.5-game-day month, the lit side toward where the sun went; M2 the real
 * near-side maria, bright ray craters (Tycho, Copernicus), a soft terminator and ashen earthshine. At night this disc
 * takes the place of sky.ts's plain white one (same spot, same size). One draw (a camera-facing quad, depth-tested so
 * hills and trees cover it), 0 lights. `?moon=0` off (the plain disc stays); `window.__tfMoon` = {stats, force({age})}.
 */

const VERT = /* glsl */ `
uniform vec3 uC, uRight, uUp;
uniform float uSize;
varying vec2 vUv;
void main(){
  vUv = position.xy;
  gl_Position = projectionMatrix*viewMatrix*vec4(uC + (uRight*position.x + uUp*position.y)*uSize, 1.);
}`;

const mariaGlsl = MARIA.map(
  (m) => `  q = length((p - vec2(${m.x.toFixed(3)}, ${m.y.toFixed(3)}))/vec2(${m.rx.toFixed(3)}, ${m.ry.toFixed(3)})); d = max(d, ${m.k.toFixed(2)}*clamp((1.1 - q + .9*(nz - .5))/.45, 0., 1.));`,
).join('\n');
const cratersGlsl = CRATERS.map(
  (c, i) => `  v = p - vec2(${c.x.toFixed(3)}, ${c.y.toFixed(3)}); r = length(v);
  b += .45*exp(-r*r/${(c.r * c.r).toFixed(5)}) + ${(c.rays * 0.1).toFixed(3)}*pow(abs(sin(atan(v.y, v.x)*${(7 + i * 2).toFixed(1)} + ${(i * 1.7).toFixed(2)})), 18.)*exp(-r/.35)*smoothstep(${c.r.toFixed(3)}, ${(c.r * 2.5).toFixed(3)}, r);`,
).join('\n');

const FRAG = /* glsl */ `
uniform vec3 uL, uRight, uUp, uF;
uniform float uEarth, uFade;
varying vec2 vUv;
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)))*43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f);
  return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ return .5*vn(p) + .25*vn(p*2.1) + .125*vn(p*4.3) + .0625*vn(p*8.7); }
void main(){
  vec2 p = vUv;
  float r2 = dot(p, p);
  float aa = fwidth(r2)*1.5 + 1e-4;
  float edge = 1. - smoothstep(1. - aa, 1., r2);
  if (edge <= 0.) discard;
  // M2 the face: maria, highland texture, ray craters
  float nz = fbm(p*7. + 2.)*.6 + fbm(p*19. + 5.)*.4;
  float d = 0., q, r; vec2 v; float b = 0.;
${mariaGlsl}
${cratersGlsl}
  float alb = .8 - .3*d + .12*(fbm(p*13.) - .5) + .07*(fbm(p*45.) - .5) + .06*smoothstep(.75, .95, vn(p*70.)) + b*(1. - .6*d);
  // the sphere: the normal under this point, lit from uL
  vec3 n = normalize(uRight*p.x + uUp*p.y - uF*sqrt(max(0., 1. - r2)));
  float c = dot(n, uL);
  float t = smoothstep(-.03, .15, c);
  float lit = t*(.55 + .45*sqrt(max(c, 0.)));
  vec3 day = vec3(1., .97, .9)*alb*lit*1.35;
  vec3 ash = vec3(.5, .56, .7)*alb*.5; // earthshine on the dark part
  float a = edge*max(lit, uEarth)*uFade;
  gl_FragColor = vec4(day + ash*(1. - t), a);
  #include <colorspace_fragment>
}`;

type Stats = { off: boolean; age: number; illum: number; phase: string; shown: boolean };

export type Moon = { stats: Stats; update(st: GameState): void };

export function createMoon(scene: THREE.Scene): Moon {
  const off = typeof location !== 'undefined' && moonOff(location.search);
  const stats: Stats = { off, age: 0, illum: 0, phase: '', shown: false };
  let forcedAge: number | null = null;
  if (typeof window !== 'undefined')
    (window as unknown as { __tfMoon: unknown }).__tfMoon = { stats, force: (f: { age?: number } | null) => (forcedAge = f?.age ?? null) };
  if (off) return { stats, update() {} };
  const U = {
    uC: { value: new THREE.Vector3() },
    uRight: { value: new THREE.Vector3(1, 0, 0) },
    uUp: { value: new THREE.Vector3(0, 1, 0) },
    uF: { value: new THREE.Vector3(0, 0, -1) },
    uL: { value: new THREE.Vector3(0, 0, 1) },
    uSize: { value: 5.85 },
    uEarth: { value: MOON.earthshine as number },
    uFade: { value: 1 },
  };
  const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, fog: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  mesh.name = 'moon';
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = false;
  mesh.visible = false;
  mesh.renderOrder = 1;
  mesh.raycast = () => {};
  let age = 0;
  mesh.onBeforeRender = (_r, _s, camera) => {
    if (!disc) return;
    const c = disc.getWorldPosition(U.uC.value);
    f.copy(c).sub(camera.position).normalize();
    right.crossVectors(f, Y).normalize();
    up.crossVectors(right, f).normalize();
    U.uF.value.copy(f);
    U.uRight.value.copy(right);
    U.uUp.value.copy(up);
    const l = lightDir([f.x, f.y, f.z] as V3, age);
    U.uL.value.set(l[0], l[1], l[2]);
  };
  scene.add(mesh);
  let disc: THREE.Object3D | null | undefined;
  const f = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  let broken = false;
  return {
    stats,
    update(st) {
      if (broken) return;
      try {
        if (disc === undefined) disc = scene.getObjectByName('sky-disc') ?? null;
        if (!disc) return; // sky.ts not there: keep out of the way
        const tod = st.timeOfDay ?? 0.5;
        const sunSin = Math.sin((tod - 0.25) * Math.PI * 2);
        age = forcedAge ?? moonAge(st.simTime ?? 0);
        const night = sunSin < 0.003; // sky.ts has moved its disc to the moon
        stats.age = Math.round(age * 1000) / 1000;
        stats.illum = Math.round(illum(age) * 100) / 100;
        stats.phase = phaseName(age).en;
        disc.visible = !night;
        mesh.visible = night;
        stats.shown = night;
        if (!night) return;
        U.uSize.value = 9 * disc.scale.x; // the plain disc's radius
        // earthshine is strongest round new moon (the Earth is 'full' then)
        U.uEarth.value = MOON.earthshine * (0.35 + 0.65 * (1 - illum(age)));
        U.uFade.value = st.weather === 'storm' ? 0.15 : st.weather === 'rain' ? 0.35 : 1;
      } catch (err) {
        broken = true;
        mesh.visible = false;
        if (disc) disc.visible = true;
        console.warn('[moon] disabled', err);
      }
    },
  };
}
