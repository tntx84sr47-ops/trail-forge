import * as THREE from 'three';
import {
  METEOR,
  type MeteorPlan,
  type Season,
  type V3,
  type Weather,
  meteorGap,
  meteorPlan,
  meteorRate,
  meteorsOff,
  nightK,
  radiantFor,
  rng,
} from './meteors-model';

/**
 * GFX-METEORS (LIVEOPS) — shooting stars on clear nights. Up to 3 streaks at once, 1 instanced draw only while one is in
 * the sky; each a ribbon on a 600 m shell round the camera, bright at the head, the tail fading behind; a fireball leaves a
 * glowing green train for a moment. Trees and hills hide them (depth test). `?meteors=0` off; `window.__tfMeteors` =
 * {stats, force()}.
 */

const VERT = /* glsl */ `
attribute vec4 aA;  // start dir, start time
attribute vec4 aB;  // end dir, duration
attribute vec2 aC;  // fireball, brightness
uniform float uT;
varying float vAlong, vAcross, vL, vFire, vTrain;
float light(float u, float fire){
  if (u <= 0. || u >= 1.) return 0.;
  float rise = smoothstep(0., .15, u);
  float flare = fire > .5 ? 1. + .8*exp(-pow((u - .78)/.08, 2.)) : 1. + .35*exp(-pow((u - .7)/.1, 2.));
  return rise*flare*(1. - smoothstep(.88, 1., u));
}
void main(){
  float u = (uT - aA.w)/aB.w;
  float fire = aC.x;
  float tailLen = fire > .5 ? .6 : .45;
  float head = clamp(u, 0., 1.), tail = clamp(u - tailLen, 0., 1.);
  vL = light(u, fire)*aC.y;
  vTrain = 0.;
  if (fire > .5 && u >= 1.) { // the persistent train: the whole path glows on and fades
    tail = 0.; head = 1.;
    vTrain = .24*exp(-(u - 1.)*aB.w/1.1);
    vL = 0.;
  }
  float s = mix(tail, head, position.x);
  vec3 dir = normalize(mix(aA.xyz, aB.xyz, s));
  vec3 p = cameraPosition + dir*${METEOR.dist.toFixed(1)};
  vec3 side = normalize(cross(normalize(aB.xyz - aA.xyz), dir));
  float w = (fire > .5 ? 4.2 : 1.5)*(.35 + .65*position.x) + (vTrain > 0. ? 1.6 : 0.);
  p += side*position.y*w;
  vAlong = position.x; vAcross = position.y; vFire = fire;
  gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.);
}`;

const FRAG = /* glsl */ `
uniform float uK;
varying float vAlong, vAcross, vL, vFire, vTrain;
void main(){
  float across = 1. - smoothstep(.15, 1., abs(vAcross));
  float body = pow(vAlong, 2.2);
  float headDot = smoothstep(.9, 1., vAlong);
  vec3 col = vFire > .5 ? mix(vec3(.55, 1., .7), vec3(1., 1., .92), headDot) : mix(vec3(.75, .85, 1.), vec3(1.), headDot);
  float a = across*(body + headDot*.8)*vL;
  a += across*vTrain*(.6 + .4*sin(vAlong*23.));
  vec3 c = vTrain > 0. ? vec3(.45, .9, .6) : col;
  gl_FragColor = vec4(c*a*uK, 1.);
  #include <colorspace_fragment>
}`;

type Stats = { off: boolean; night: number; rate: number; live: number; seen: number; fireballs: number };

export type Meteors = {
  stats: Stats;
  update(now: number, st: { timeOfDay?: number; weather?: Weather; season?: Season }): void;
};

export function createMeteors(scene: THREE.Scene): Meteors {
  const off = typeof location !== 'undefined' && meteorsOff(location.search);
  const stats: Stats = { off, night: 0, rate: 0, live: 0, seen: 0, fireballs: 0 };
  let forced: { az: number; el: number; fire?: boolean; dur?: number; u?: number } | null = null;
  if (typeof window !== 'undefined')
    (window as unknown as { __tfMeteors: unknown }).__tfMeteors = { stats, force: (f: { az: number; el: number; fire?: boolean; dur?: number; u?: number }) => (forced = f) };
  if (off) return { stats, update() {} };

  const g = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(1, 2, 6, 1);
  quad.translate(0.5, 0, 0);
  g.index = quad.index;
  g.setAttribute('position', quad.getAttribute('position'));
  const n = METEOR.slots;
  const aA = new THREE.InstancedBufferAttribute(new Float32Array(n * 4).fill(-1e6), 4).setUsage(THREE.DynamicDrawUsage);
  const aB = new THREE.InstancedBufferAttribute(new Float32Array(n * 4).fill(1), 4).setUsage(THREE.DynamicDrawUsage);
  const aC = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aA', aA);
  g.setAttribute('aB', aB);
  g.setAttribute('aC', aC);
  g.instanceCount = n;
  const U = { uT: { value: 0 }, uK: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.name = 'meteors';
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.visible = false;
  mesh.renderOrder = 2;
  mesh.raycast = () => {};
  scene.add(mesh);

  const t0 = typeof performance !== 'undefined' ? performance.now() / 1000 : 0;
  const ends = new Float64Array(n); // when each slot is free again (s since t0)
  let nightSeed = 0,
    wasNight = false,
    count = 0,
    nextAt = Infinity;
  let R: V3 = radiantFor(1);
  const rand = rng(0x3e7e0);
  let broken = false;

  function spawn(t: number, p: MeteorPlan, now = t): void {
    let i = 0;
    for (let k = 1; k < n; k++) if (ends[k]! < ends[i]!) i = k;
    if (ends[i]! > now) return; // all busy: this one is missed
    aA.setXYZW(i, p.a[0], p.a[1], p.a[2], t);
    aB.setXYZW(i, p.b[0], p.b[1], p.b[2], p.dur);
    aC.setXY(i, p.fire ? 1 : 0, p.bright);
    aA.needsUpdate = aB.needsUpdate = aC.needsUpdate = true;
    ends[i] = t + p.dur * (p.fire ? 1 + METEOR.trailS / p.dur : 1) + 0.05;
    stats.seen++;
    if (p.fire) stats.fireballs++;
  }

  return {
    stats,
    update(now, st) {
      if (broken) return;
      try {
        const t = now / 1000 - t0;
        U.uT.value = t;
        const tod = st.timeOfDay ?? 0.5;
        const weather = (st.weather ?? 'clear') as Weather;
        const nk = nightK(tod);
        const night = nk >= 0.5;
        if (night && !wasNight) {
          nightSeed++;
          R = radiantFor(nightSeed * 7919);
          count = 0;
        }
        wasNight = night;
        const rate = meteorRate(tod, (st.season ?? 'wet') as Season, weather);
        if (rate > 0 && !Number.isFinite(nextAt)) nextAt = t + meteorGap(rand(), rate);
        if (rate <= 0) nextAt = Infinity;
        if (forced) {
          const f = forced;
          forced = null;
          const c = Math.cos(f.el);
          const a: V3 = [Math.cos(f.az) * c, Math.sin(f.el), Math.sin(f.az) * c];
          const b: V3 = [Math.cos(f.az + 0.32) * Math.cos(f.el - 0.17), Math.sin(f.el - 0.17), Math.sin(f.az + 0.32) * Math.cos(f.el - 0.17)];
          const dur = f.dur ?? (f.fire ? 2.6 : 0.9);
          spawn(t - (f.u ?? 0) * dur, { a, b, dur, fire: !!f.fire, bright: 1 }, t); // QA: u = how far along it already is
        } else if (t >= nextAt) {
          spawn(t, meteorPlan(nightSeed * 7919, count++, R));
          nextAt = t + meteorGap(rand(), rate);
        }
        U.uK.value = nk * (weather === 'clear' ? 1 : 0);
        let live = 0;
        for (let i = 0; i < n; i++) if (ends[i]! > t) live++;
        mesh.visible = live > 0 && U.uK.value > 0.01;
        stats.night = Math.round(nk * 100) / 100;
        stats.rate = Math.round(rate * 10) / 10;
        stats.live = mesh.visible ? live : 0;
      } catch (err) {
        broken = true;
        mesh.visible = false;
        console.warn('[meteors] disabled', err);
      }
    },
  };
}
