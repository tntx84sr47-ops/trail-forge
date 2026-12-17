import * as THREE from 'three';
import type { GameState } from '@shared/types.ts';
import { HALO, type Season, type Weather, bodyDir, dogAz, haloK, halosOff } from './halos-model';

/**
 * GFX-HALOS (LIVEOPS) — H1 the 22° halo round the sun or the moon, H2 sun dogs level with a low sun, H3 the corona
 * round the moon, on the days and nights with thin cloud. One sky shell beyond the far mountain rings (depth-tested),
 * drawn only while one of them is up; 0 lights; nothing on Low. `?halos=0` off; `window.__tfHalos` = {stats, force()}.
 */

const VERT = /* glsl */ `
uniform float uR;
varying vec3 vDir;
void main(){
  vDir = normalize(position);
  gl_Position = projectionMatrix*viewMatrix*vec4(cameraPosition + vDir*uR, 1.);
}`;

const FRAG = /* glsl */ `
uniform vec3 uB;
uniform float uHalo, uDogs, uCorona, uDogAz, uMoon;
varying vec3 vDir;
const float R = ${HALO.r.toFixed(5)};
float wrapPi(float a){ return a - 6.28318*floor((a + 3.14159)/6.28318); }
void main(){
  vec3 v = normalize(vDir);
  vec3 b = normalize(uB);
  float th = acos(clamp(dot(v, b), -1., 1.));
  vec3 col = vec3(0.); float a = 0.;
  // H1 the 22° ring: a sharp reddish inner edge, a soft white-blue outside
  float inner = smoothstep(R - .012, R + .004, th);
  float ring = inner*exp(-max(th - R, 0.)/.028);
  vec3 hc = mix(vec3(1., .62, .45), vec3(.92, .95, 1.), smoothstep(R, R + .03, th));
  float aH = ring*uHalo*(uMoon > .5 ? .13 : .11);
  // H2 sun dogs: level with the sun, just outside the halo, red toward the sun, a faint white tail away from it
  float aD = 0.; vec3 dc = vec3(0.);
  if (uDogs > .001) {
    float azv = atan(v.z, v.x), azb = atan(b.z, b.x);
    float elv = asin(clamp(v.y, -1., 1.)), elb = asin(clamp(b.y, -1., 1.));
    float dy = elv - elb;
    for (int i = 0; i < 2; i++) {
      float sgn = i == 0 ? 1. : -1.;
      float dx = wrapPi(azv - (azb + sgn*uDogAz))*cos(elb)*sgn; // > 0 away from the sun
      float spot = exp(-(dy*dy)/(.016*.016) - (dx*dx)/(.022*.022));
      float tail = exp(-(dy*dy)/(.006*.006))*exp(-max(dx, 0.)/.07)*step(0., dx)*.12;
      float k = spot + tail;
      vec3 c = mix(vec3(1., .45, .3), mix(vec3(1., .95, .7), vec3(.75, .85, 1.), smoothstep(0., .03, dx)), smoothstep(-.02, .005, dx));
      dc += c*k; aD += k;
    }
    dc /= max(aD, 1e-4);
    aD *= uDogs*.4;
  }
  // H3 the corona: a pale bluish aureole and a brownish-red ring ~2.6° out
  float aC = 0.; vec3 cc = vec3(0.);
  if (uCorona > .001) {
    float aure = exp(-th/.03)*.5;
    float r1 = exp(-pow((th - .045)/.008, 2.))*.35;
    float r2 = exp(-pow((th - .075)/.01, 2.))*.15;
    cc = (vec3(.8, .88, 1.)*aure + vec3(.85, .55, .45)*r1 + vec3(.6, .8, .75)*r2)/max(aure + r1 + r2, 1e-4);
    aC = (aure + r1 + r2)*uCorona*smoothstep(.012, .03, th); // the moon's own disc stays clean
  }
  a = aH + aD + aC;
  col = hc*aH + dc*aD + cc*aC;
  if (a < .003) discard;
  gl_FragColor = vec4(col, 1.); // additive light

  #include <colorspace_fragment>
}`;

type Stats = { off: boolean; halo: number; dogs: number; corona: number; moon: boolean };
type Force = { halo?: number; dogs?: number; corona?: number } | null;

export type Halos = { stats: Stats; update(st: GameState, player: { x: number; y: number; z: number }): void };

export function createHalos(scene: THREE.Scene): Halos {
  const off = typeof location !== 'undefined' && halosOff(location.search);
  const stats: Stats = { off, halo: 0, dogs: 0, corona: 0, moon: false };
  let forced: Force = null;
  if (typeof window !== 'undefined') (window as unknown as { __tfHalos: unknown }).__tfHalos = { stats, force: (f: Force) => (forced = f) };
  if (off) return { stats, update() {} };
  const U = { uR: { value: 1540 }, uB: { value: new THREE.Vector3(1, 0.3, 0) }, uHalo: { value: 0 }, uDogs: { value: 0 }, uCorona: { value: 0 }, uDogAz: { value: 0.4 }, uMoon: { value: 0 } };
  const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide, fog: false });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32, 0, Math.PI * 2, 0, Math.PI * 0.55), mat);
  mesh.name = 'halos';
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = false;
  mesh.visible = false;
  mesh.renderOrder = -1;
  mesh.raycast = () => {};
  const body = new THREE.Vector3(); // the sun / moon disc as sky.ts draws it: 180 m from the player, not the camera
  mesh.onBeforeRender = (_r, _s, cam) => {
    U.uR.value = Math.min(1540, ((cam as THREE.PerspectiveCamera).far ?? 1600) * 0.96);
    U.uB.value.copy(body).sub(cam.position).normalize(); // the ring centres on the disc as this camera sees it
  };
  scene.add(mesh);
  let broken = false;
  return {
    stats,
    update(st, player) {
      if (broken) return;
      try {
        const tod = st.timeOfDay ?? 0.5;
        let k = haloK(tod, st.simTime ?? 0, (st.weather ?? 'clear') as Weather, (st.season ?? 'wet') as Season);
        if (forced) k = { halo: forced.halo ?? 0, dogs: forced.dogs ?? 0, corona: forced.corona ?? 0 };
        if (st.quality === 'low') k = { halo: 0, dogs: 0, corona: 0 };
        const b = bodyDir(tod);
        body.set(player.x + b.d[0] * 180, player.y + b.d[1] * 180, player.z + b.d[2] * 180);
        U.uMoon.value = b.moon ? 1 : 0;
        U.uHalo.value = k.halo;
        U.uDogs.value = b.moon ? 0 : k.dogs;
        U.uCorona.value = b.moon ? k.corona : 0;
        U.uDogAz.value = dogAz(Math.asin(Math.max(-1, Math.min(1, b.d[1]))));
        stats.halo = Math.round(k.halo * 100) / 100;
        stats.dogs = Math.round(U.uDogs.value * 100) / 100;
        stats.corona = Math.round(U.uCorona.value * 100) / 100;
        stats.moon = b.moon;
        mesh.visible = k.halo > 0.01 || U.uDogs.value > 0.01 || U.uCorona.value > 0.01;
      } catch (err) {
        broken = true;
        mesh.visible = false;
        console.warn('[halos] disabled', err);
      }
    },
  };
}
