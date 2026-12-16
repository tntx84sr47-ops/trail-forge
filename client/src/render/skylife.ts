import * as THREE from 'three';
import { particleSeeds } from './campfire-fx-model';
import {
  MURM,
  MURM_COUNT,
  SKEIN,
  SKEIN_MAX,
  type Quality,
  type Season,
  type SkeinPlan,
  type Weather,
  formationSlot,
  murmK,
  murmPlace,
  skeinFade,
  skeinLeader,
  skeinPlan,
  skylifeOff,
  sunAzimuth,
} from './skylife-model';

/**
 * GFX-SKYLIFE (LIVEOPS) — «life in the sky».
 * S1: a skein of geese / cranes (V or echelon) crosses high over the land now and then — 1 instanced draw while it flies.
 * S2: on clear evenings a starling murmuration swirls against the sunset, then pours down into the woods — 1 Points draw.
 * All motion is in the vertex shaders; the CPU sets a handful of uniforms. `?skylife=0` off; `window.__tfSkylife` = stats
 * and `force()` for QA shots.
 */

const BIRD_VERT = /* glsl */ `
attribute vec4 aForm;   // back, lateral, seed, 0
uniform vec3 uLead;
uniform vec2 uFwd;
uniform float uT, uScale, uFade, uFreq;
varying float vA;
void main(){
  vec3 l = position*uScale;
  float root = .08*uScale;
  float ph = uT*uFreq*6.2832 - aForm.x*.32 + aForm.z*.6;
  float glide = smoothstep(.55, .9, sin(uT*.21 + aForm.z*5.));
  float th = sin(ph)*.6*(1. - .85*glide) + .1;
  float ax = abs(l.x);
  if (ax > root) {
    float r = ax - root;
    float th2 = th*(1. + .6*smoothstep(.37*uScale, .8*uScale, r));
    l.y += r*sin(th2);
    l.x = sign(l.x)*(root + r*cos(th2));
  }
  l.y -= sin(ph)*.04*uScale;
  vec3 f = vec3(uFwd.x, 0., uFwd.y);
  vec3 R = vec3(-uFwd.y, 0., uFwd.x);
  float back = aForm.x*(1. + .05*sin(uT*.3 + aForm.z*6.));
  vec3 wob = vec3(sin(uT*.6 + aForm.z*9.), .6*sin(uT*.45 + aForm.z*13.), sin(uT*.5 + aForm.z*7.))*.6;
  vec3 w = uLead - f*back + R*aForm.y + wob + R*l.x + vec3(0., l.y, 0.) + f*l.z;
  float d = length(w - cameraPosition);
  vA = uFade*(1. - .6*(1. - exp(-d/700.)));
  gl_Position = projectionMatrix*viewMatrix*vec4(w, 1.);
}`;

const BIRD_FRAG = /* glsl */ `
uniform vec3 uCol;
varying float vA;
void main(){
  if (vA < .01) discard;
  gl_FragColor = vec4(uCol, vA);
  #include <colorspace_fragment>
}`;

const MURM_VERT = /* glsl */ `
attribute vec4 aSeed;
uniform vec3 uC, uSize;
uniform float uT, uK, uSettle, uAlt, uPx;
varying float vA;
void main(){
  float th = 6.2832*aSeed.x, phi = acos(2.*aSeed.y - 1.), rr = pow(aSeed.z, .33);
  vec3 p = rr*vec3(sin(phi)*cos(th), cos(phi), sin(phi)*sin(th));
  float t = uT*.09;
  p *= vec3(1. + .55*sin(t*.9), .45 + .3*sin(t*1.3 + 1.), .9 + .5*cos(t*.7 + 2.));
  p += .38*vec3(sin(p.y*2.4 + t*1.7), sin(p.z*2.2 + t*1.3 + 1.), sin(p.x*2. + t*1.1 + 2.));
  p += .22*vec3(sin(p.z*3.3 - t*2.1), sin(p.x*2.9 - t*1.7), sin(p.y*3.1 - t*1.9));
  float a = t*.8 + sin(t*.37)*1.3, c = cos(a), s = sin(a);
  p.xz = mat2(c, -s, s, c)*p.xz;
  float b = sin(t*.53)*.5, cb = cos(b), sb = sin(b);
  p.yz = mat2(cb, -sb, sb, cb)*p.yz;
  vec3 w = uC + p*uSize*(1. - .6*uSettle) + vec3(sin(t*.31)*22., sin(t*.47)*4., cos(t*.27)*22.);
  w += vec3(sin(uT*2.3 + aSeed.w*40.), sin(uT*2.9 + aSeed.x*40.), sin(uT*2.1 + aSeed.y*40.))*.35;
  // settling: the birds pour down into the wood a few at a time
  float q = clamp((uSettle - aSeed.w*.7)/.3, 0., 1.);
  w.y -= q*q*uAlt;
  vec4 mv = viewMatrix*vec4(w, 1.);
  float d = -mv.z;
  vA = step(aSeed.w, uK)*(1. - smoothstep(.75, 1., q))*(1. - .6*(1. - exp(-d/700.)));
  gl_PointSize = vA > .01 ? clamp(uPx*.6/max(d, 1.), 2., 4.) : 0.;
  gl_Position = projectionMatrix*mv;
}`;

const MURM_FRAG = /* glsl */ `
uniform vec3 uCol;
varying float vA;
void main(){
  vec2 q = gl_PointCoord - .5;
  if (dot(q, q) > .25 || vA < .01) discard;
  gl_FragColor = vec4(uCol, vA*.9);
  #include <colorspace_fragment>
}`;

/** One goose / crane, flat silhouette (x right, z forward, metres before scale): body, neck, two two-part wings. 11 triangles. */
function birdGeometry(): THREE.InstancedBufferGeometry {
  const v: number[] = [];
  const quad = (a: number[], b: number[], c: number[], d: number[]) => v.push(...a, ...b, ...c, ...a, ...c, ...d);
  quad([-0.09, 0, 0.15], [0.09, 0, 0.15], [0.05, 0, -0.48], [-0.05, 0, -0.48]); // body
  v.push(-0.035, 0, 0.15, 0.035, 0, 0.15, 0, 0, 0.72); // long neck + head
  for (const s of [-1, 1]) {
    quad([s * 0.08, 0, 0.13], [s * 0.08, 0, -0.17], [s * 0.45, 0, -0.12], [s * 0.45, 0, 0.12]); // inner wing
    quad([s * 0.45, 0, 0.12], [s * 0.45, 0, -0.12], [s * 0.85, 0, -0.06], [s * 0.8, 0, 0.04]); // outer wing to the tip
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  return g;
}

type Stats = { off: boolean; skein: number; skeinS: number; murm: number; murmK: number; settle: number; slot: number };
type Force = { heading: number; offset: number; s: number; alt?: number; count?: number; kind?: 'v' | 'line' };

export type SkyLife = {
  stats: Stats;
  update(
    now: number,
    scene: THREE.Scene,
    cam: THREE.Vector3,
    heightAt: (x: number, z: number) => number,
    st: { timeOfDay?: number; weather?: Weather; season?: Season; quality?: string },
  ): void;
};

export function createSkyLife(scene: THREE.Scene): SkyLife {
  const off = typeof location !== 'undefined' && skylifeOff(location.search);
  const stats: Stats = { off, skein: 0, skeinS: 0, murm: 0, murmK: 0, settle: 0, slot: -1 };
  let force: Force | null = null;
  if (typeof window !== 'undefined')
    (window as unknown as { __tfSkylife: unknown }).__tfSkylife = { stats, force: (f: Force) => (force = f) };
  if (off) return { stats, update() {} };

  const time = { value: 0 };
  const dark = new THREE.Color(0.075, 0.07, 0.068);

  // S1 skein
  const bg = birdGeometry();
  const aForm = new THREE.InstancedBufferAttribute(new Float32Array(SKEIN.maxBirds * 4), 4).setUsage(THREE.DynamicDrawUsage);
  bg.setAttribute('aForm', aForm);
  bg.instanceCount = 0;
  const birdU = {
    uLead: { value: new THREE.Vector3() },
    uFwd: { value: new THREE.Vector2(1, 0) },
    uT: time,
    uScale: { value: SKEIN.scale },
    uFade: { value: 0 },
    uFreq: { value: 2.6 },
    uCol: { value: dark.clone() },
  };
  const birdMat = new THREE.ShaderMaterial({
    uniforms: birdU,
    vertexShader: BIRD_VERT,
    fragmentShader: BIRD_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const skein = new THREE.Mesh(bg, birdMat);
  skein.name = 'skylife-skein';

  // S2 murmuration
  const mmax = MURM_COUNT.ultra;
  const mg = new THREE.BufferGeometry();
  mg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(mmax * 3), 3));
  mg.setAttribute('aSeed', new THREE.BufferAttribute(particleSeeds(mmax, 211), 4));
  const murmU = {
    uC: { value: new THREE.Vector3() },
    uSize: { value: new THREE.Vector3(...MURM.size) },
    uT: time,
    uK: { value: 0 },
    uSettle: { value: 0 },
    uAlt: { value: 40 },
    uPx: { value: 600 },
    uCol: { value: dark.clone() },
  };
  const murmMat = new THREE.ShaderMaterial({ uniforms: murmU, vertexShader: MURM_VERT, fragmentShader: MURM_FRAG, transparent: true, depthWrite: false });
  const murm = new THREE.Points(mg, murmMat);
  murm.name = 'skylife-murmuration';
  const bufSize = new THREE.Vector2();
  murm.onBeforeRender = (renderer, _s, camera) => {
    renderer.getDrawingBufferSize(bufSize);
    murmU.uPx.value = bufSize.y * 0.5 * ((camera as THREE.PerspectiveCamera).projectionMatrix.elements[5] ?? 1.7);
  };

  for (const o of [skein, murm]) {
    o.frustumCulled = false;
    o.castShadow = false;
    o.receiveShadow = false;
    o.visible = false;
    o.renderOrder = 3;
    o.raycast = () => {};
    scene.add(o);
  }

  let plan: SkeinPlan | null = null;
  let planSlot = -1,
    planT0 = 0,
    groundY = 0;
  const anchor = { x: 0, z: 0 };
  let place: { x: number; z: number; alt: number } | null = null;
  let evenings = 0;
  let broken = false;

  function setPlan(p: SkeinPlan | null, cam: THREE.Vector3, heightAt: (x: number, z: number) => number, t0: number): void {
    plan = p;
    planT0 = t0;
    anchor.x = cam.x;
    anchor.z = cam.z;
    groundY = heightAt(cam.x, cam.z);
    if (!p) {
      bg.instanceCount = 0;
      return;
    }
    const seeds = particleSeeds(p.count, planSlot + 7);
    for (let i = 0; i < p.count; i++) {
      const [back, lat] = formationSlot(p.kind, i, p.half);
      aForm.setXYZW(i, back, lat, seeds[i * 4]!, 0);
    }
    aForm.needsUpdate = true;
    bg.instanceCount = p.count;
    birdU.uFwd.value.set(Math.cos(p.heading), Math.sin(p.heading));
    birdU.uFreq.value = p.kind === 'line' ? 2.1 : 2.7; // cranes beat slower than geese
  }

  return {
    stats,
    update(now, _scene, cam, heightAt, st) {
      if (broken) return;
      try {
        const q = ((st.quality ?? 'high') in MURM_COUNT ? st.quality : 'high') as Quality;
        const weather = (st.weather ?? 'clear') as Weather;
        const tod = st.timeOfDay ?? 0.5;
        const sec = now / 1000;
        time.value = sec % 3600;

        // S1 skein
        const slot = Math.floor(sec / SKEIN.slotS);
        if (force) {
          const f = force;
          force = null;
          planSlot = slot;
          const p: SkeinPlan = { heading: f.heading, offset: f.offset, alt: f.alt ?? 55, count: Math.min(SKEIN_MAX[q], f.count ?? 19), kind: f.kind ?? 'v', half: 0.55, delay: 0 };
          setPlan(p, cam, heightAt, sec - (f.s + SKEIN.halfPath) / SKEIN.speed);
        } else if (slot !== planSlot) {
          planSlot = slot;
          setPlan(skeinPlan(slot, tod, st.season ?? 'wet', weather, SKEIN_MAX[q]), cam, heightAt, slot * SKEIN.slotS);
        }
        stats.slot = slot;
        skein.visible = false;
        stats.skein = 0;
        if (plan) {
          const L = skeinLeader(plan, sec - planT0, anchor);
          if (L.on && weather !== 'storm') {
            birdU.uLead.value.set(L.x, groundY + plan.alt, L.z);
            birdU.uFade.value = skeinFade(L.s);
            skein.visible = birdU.uFade.value > 0.01;
            stats.skein = skein.visible ? plan.count : 0;
            stats.skeinS = Math.round(L.s);
          }
        }

        // S2 murmuration
        const m = murmK(tod, weather);
        const n = MURM_COUNT[q];
        if (m.k > 0.001 && n > 0) {
          if (!place) {
            place = murmPlace(++evenings * 7919 + Math.floor(sec), cam, sunAzimuth(tod));
            murmU.uAlt.value = place.alt;
            murmU.uC.value.set(place.x, heightAt(place.x, place.z) + place.alt, place.z);
          }
          murmU.uK.value = m.k * (n / MURM_COUNT.ultra);
          murmU.uSettle.value = m.settle;
          murm.visible = true;
        } else {
          place = null;
          murm.visible = false;
        }
        stats.murm = murm.visible ? Math.round(murmU.uK.value * MURM_COUNT.ultra) : 0;
        stats.murmK = Math.round(m.k * 100) / 100;
        stats.settle = Math.round(m.settle * 100) / 100;
      } catch (err) {
        broken = true;
        skein.visible = murm.visible = false;
        console.warn('[skylife] disabled', err);
      }
    },
  };
}
