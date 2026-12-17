import * as THREE from 'three';
import type { GameState } from '@shared/types.ts';
import { mistEnv } from './mist-env.ts';
import {
  WL,
  type Season,
  type WaterField,
  type WaterSpot,
  type Weather,
  flyK,
  leapRate,
  nearShore,
  nextGap,
  pickSpot,
  riseRate,
  rng,
  sheetsNear,
  waterField,
  waterlifeOff,
} from './waterlife-model';

/**
 * GFX-WATERLIFE (LIVEOPS) — life on the water near the player: W1 fish rise rings, W2 a fish leaping in a silver arc
 * with splash rings, W3 dragonflies hovering and darting over the water by the shore. One instanced draw (quads; the
 * shapes are drawn in the fragment shader), only while something is alive; 0 lights. The water is GFX-MIST's (lake,
 * rivers, tarns). `?waterlife=0` off; `window.__tfWaterLife` = {stats, force(kind, at?), freeze(on)}.
 */

const VERT = /* glsl */ `
attribute vec4 aP;  // x, y (water surface), z, start time
attribute vec4 aQ;  // kind (0 ring, 1 fish, 2 dragonfly), life, size, heading
attribute vec4 aR;  // fish: top height, arc length; fly: seed, radius
uniform float uT;
varying vec2 vUv;
varying float vKind, vU, vY, vW, vBeat;
float h1(float n){ return fract(sin(n)*43758.5453); }
vec3 flyAt(float seed, float tt, float R){
  float seg = 1.7;
  float i = floor(tt/seg), f = fract(tt/seg);
  vec3 a = vec3((h1(seed + i*7.1) - .5)*2.*R, .35 + .75*h1(seed + i*3.7), (h1(seed + i*5.3) - .5)*2.*R);
  vec3 b = vec3((h1(seed + (i + 1.)*7.1) - .5)*2.*R, .35 + .75*h1(seed + (i + 1.)*3.7), (h1(seed + (i + 1.)*5.3) - .5)*2.*R);
  vec3 p = mix(a, b, smoothstep(.62, 1., f));
  p += vec3(sin(tt*7.3 + seed), sin(tt*9.1 + seed*2.)*.6, cos(tt*6.7 + seed))*.035; // the hover wobble
  return p;
}
void main(){
  float kind = aQ.x, life = aQ.y, size = aQ.z;
  float u = (uT - aP.w)/life;
  vKind = kind; vU = u; vUv = position.xy; vBeat = 0.;
  if (u < 0. || u > 1.) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec3 base = aP.xyz;
  vec3 p;
  if (kind < .5) {
    // W1 a rise ring: a flat quad on the water
    p = base + vec3(position.x*size*2.3, .025, position.y*size*2.3);
    vY = base.y + 1.;
    vW = size;
  } else {
    vec3 c, axis;
    float len, wid;
    if (kind < 1.5) {
      // W2 the leap: along the heading, a parabola; the body pitched along its path
      vec3 d = vec3(cos(aQ.w), 0., sin(aQ.w));
      c = base + d*(u - .5)*aR.y + vec3(0., aR.x*4.*u*(1. - u) - .06, 0.);
      float pitch = atan(4.*aR.x/max(aR.y, .1)*(1. - 2.*u));
      axis = normalize(d*cos(pitch) + vec3(0., sin(pitch), 0.));
      len = size; wid = size*.42;
    } else {
      // W3 a dragonfly round its anchor; it flies in for the first 1.5 s and away for the last
      float tt = uT - aP.w;
      float R = aR.y;
      vec3 q = flyAt(aR.x, tt, R), q2 = flyAt(aR.x, tt + .08, R);
      float inK = 1. - smoothstep(0., 1.5, tt), outK = smoothstep(life - 1.5, life, tt);
      q += vec3(cos(aR.x), .25, sin(aR.x))*12.*(inK*inK + outK*outK);
      c = base + q;
      vec3 v = q2 - q; v.y *= .3;
      axis = length(v) > 1e-4 ? normalize(v) : vec3(cos(aR.x), 0., sin(aR.x));
      len = size; wid = size*1.15;
      vBeat = uT;
    }
    // a billboard turned round the body axis, so it faces the camera as much as it can
    vec3 toCam = normalize(cameraPosition - c);
    vec3 side = cross(axis, toCam);
    side = length(side) > 1e-3 ? normalize(side) : vec3(0., 1., 0.);
    p = c + axis*position.x*len + side*position.y*wid;
    vY = p.y - base.y;
    vW = size;
  }
  gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.);
}`;

const FRAG = /* glsl */ `
uniform vec3 uSky;
uniform float uLight;
varying vec2 vUv;
varying float vKind, vU, vY, vW, vBeat;
float ring(float d, float r, float w){ return exp(-pow((d - r)/w, 2.)); }
void main(){
  vec3 col; float a;
  if (vKind < .5) {
    // two rings, the inner one later; a bright crest and a darker trough inside it
    float d = length(vUv)*2.3*vW;
    float u = clamp(vU, 0., 1.);
    float r1 = vW*(1. - pow(1. - u, 3.));
    float u2 = clamp((vU - .18)/.82, 0., 1.);
    float r2 = vW*.62*(1. - pow(1. - u2, 3.));
    float s1 = pow(1. - u, 1.5)*clamp(u/.06, 0., 1.);
    float s2 = pow(1. - u2, 1.5)*clamp(u2/.06, 0., 1.)*.8;
    float w = .06 + .05*u;
    float crest = ring(d, r1, w)*s1 + ring(d, r2, w)*s2;
    float trough = ring(d, r1 - w*1.6, w)*s1 + ring(d, r2 - w*1.6, w)*s2;
    col = mix(uSky*.38, min(uSky*1.35 + .12, vec3(1.)), step(trough, crest));
    a = max(crest*.75, trough*.5);
  } else if (vKind < 1.5) {
    // a small fish seen from the side: a body ellipse and a forked tail; silver belly, dark back, a glint
    vec2 q = vUv; // x along the body (-.5 tail … .5 nose), y across
    float body = step(pow((q.x - .06)/.42, 2.) + pow(q.y/.36, 2.), 1.);
    float tail = step(q.x, -.3)*step(-.5, q.x)*step(abs(q.y), (-.3 - q.x)*1.9)*step(.03, abs(q.y) + (q.x + .5)*.3);
    a = max(body, tail);
    if (vY < 0.) a = 0.; // still under the water
    col = mix(vec3(.82, .86, .88), vec3(.22, .27, .24), smoothstep(-.05, .2, q.y));
    col += vec3(.5)*exp(-pow((q.y + .05)/.06, 2.))*body*.6;
    col *= uLight;
  } else {
    // a dragonfly: a slim blue-green body, a head, four glassy wings shimmering as they beat
    vec2 q = vUv;
    float bodyK = step(abs(q.y), .045 - .02*smoothstep(.1, -.45, q.x))*step(-.48, q.x)*step(q.x, .3);
    float head = step(length(q - vec2(.33, 0.)), .065);
    float beat = .55 + .45*sin(vBeat*95. + q.y*3.);
    float w1 = step(pow((q.x - .1)/.1, 2.) + pow((abs(q.y) - .26)/.24, 2.), 1.);
    float w2 = step(pow((q.x + .07)/.09, 2.) + pow((abs(q.y) - .25)/.23, 2.), 1.);
    float wing = max(w1, w2);
    float solid = max(bodyK, head);
    col = mix(vec3(.75, .85, .9)*(.8 + .5*beat), mix(vec3(.03, .14, .4), vec3(.02, .05, .1), head), solid);
    a = max(solid, wing*(.28 + .25*beat));
    col *= solid > .5 ? uLight : max(uLight, .6);
  }
  if (a < .01) discard;
  gl_FragColor = vec4(col, a);
  #include <colorspace_fragment>
}`;

type Kind = 'rise' | 'leap' | 'fly';
type Stats = { off: boolean; water: number; rises: number; leaps: number; flies: number; live: number; frozen: boolean; last: string };

export type WaterLife = {
  stats: Stats;
  update(now: number, camera: THREE.Camera, st: GameState): void;
};

export function createWaterLife(scene: THREE.Scene): WaterLife {
  const off = typeof location !== 'undefined' && waterlifeOff(location.search);
  const stats: Stats = { off, water: 0, rises: 0, leaps: 0, flies: 0, live: 0, frozen: false, last: '' };
  const queue: { kind: Kind; at?: WaterSpot }[] = [];
  let freezeWanted: boolean | null = null;
  if (typeof window !== 'undefined')
    (window as unknown as { __tfWaterLife: unknown }).__tfWaterLife = {
      stats,
      force: (kind: Kind, at?: WaterSpot) => queue.push({ kind, at }),
      freeze: (on: boolean) => (freezeWanted = on),
    };
  if (off) return { stats, update() {} };

  const n = WL.rings + WL.fish + WL.flies;
  const g = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(1, 1);
  g.index = quad.index;
  g.setAttribute('position', quad.getAttribute('position'));
  const aP = new THREE.InstancedBufferAttribute(new Float32Array(n * 4).fill(-1e6), 4).setUsage(THREE.DynamicDrawUsage);
  const aQ = new THREE.InstancedBufferAttribute(new Float32Array(n * 4).fill(1), 4).setUsage(THREE.DynamicDrawUsage);
  const aR = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aP', aP);
  g.setAttribute('aQ', aQ);
  g.setAttribute('aR', aR);
  g.instanceCount = n;
  const U = { uT: { value: 0 }, uSky: { value: new THREE.Color(0.6, 0.7, 0.8) }, uLight: { value: 1 } };
  const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const mesh = new THREE.Mesh(g, mat);
  mesh.name = 'waterlife';
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.visible = false;
  mesh.raycast = () => {};
  scene.add(mesh);

  const ends = new Float64Array(n); // when each slot is free (s, layer clock)
  const rand = rng(0x5a1e7);
  let field: WaterField | null = null;
  let fieldKey = '';
  let near: WaterField['sheets'] = [];
  let nearAt = { x: 1e9, z: 1e9 };
  let t = 0, lastNow = -1, frozen = false;
  let nextRise = 0, nextLeap = 0;
  let broken = false;
  const fwd = new THREE.Vector3();

  const slot = (from: number, count: number): number => {
    let i = from;
    for (let k = from + 1; k < from + count; k++) if (ends[k]! < ends[i]!) i = k;
    return ends[i]! <= t ? i : -1;
  };
  const put = (i: number, p: WaterSpot, t0: number, kind: number, life: number, size: number, head: number, r0 = 0, r1 = 0) => {
    aP.setXYZW(i, p.x, p.y, p.z, t0);
    aQ.setXYZW(i, kind, life, size, head);
    aR.setXYZW(i, r0, r1, 0, 0);
    aP.needsUpdate = aQ.needsUpdate = aR.needsUpdate = true;
    ends[i] = t0 + life;
  };
  const lerp = (r: readonly [number, number], k: number) => r[0] + (r[1] - r[0]) * k;
  const ring = (p: WaterSpot, t0: number, big = 1) => {
    const i = slot(0, WL.rings);
    if (i >= 0) put(i, p, t0, 0, lerp(WL.ringLife, rand()) * (big > 1 ? 0.8 : 1), lerp(WL.ringR, rand()) * big, 0);
  };
  const rise = (p: WaterSpot) => {
    ring(p, t);
    stats.rises++;
  };
  const leap = (p: WaterSpot) => {
    const i = slot(WL.rings, WL.fish);
    if (i < 0) return;
    const dur = lerp(WL.leapS, rand()), head = rand() * Math.PI * 2, L = lerp(WL.leapL, rand());
    put(i, p, t, 1, dur, lerp(WL.fishLen, rand()), head, lerp(WL.leapH, rand()), L);
    const dx = Math.cos(head) * L * 0.5, dz = Math.sin(head) * L * 0.5;
    ring({ x: p.x - dx, z: p.z - dz, y: p.y }, t, 0.7);
    ring({ x: p.x + dx, z: p.z + dz, y: p.y }, t + dur, 1.25);
    stats.leaps++;
  };
  const fly = (p: WaterSpot, life?: number) => {
    const i = slot(WL.rings + WL.fish, WL.flies);
    if (i < 0) return;
    put(i, p, t, 2, life ?? lerp(WL.flyLife, rand()), WL.flySize, 0, 1 + rand() * 100, WL.flyR);
    stats.flies++;
  };
  /** QA: a spot 8–16 m ahead of the camera, else any. */
  const spotAhead = (cam: THREE.Vector3): WaterSpot | null => {
    const fl = Math.hypot(fwd.x, fwd.z) || 1;
    if (!field) return null;
    let best: WaterSpot | null = null, bestS = -1e9;
    for (let k = 0; k < 60; k++) {
      const p = pickSpot(field, near, cam.x, cam.z, rand, 1);
      if (!p) continue;
      const dx = p.x - cam.x, dz = p.z - cam.z, d = Math.hypot(dx, dz);
      const s = (dx * fwd.x + dz * fwd.z) / d / fl - Math.abs(d - 9) * 0.08;
      if (s > bestS) { bestS = s; best = p; }
    }
    return best;
  };

  return {
    stats,
    update(now, camera, st) {
      const cam = camera.position;
      if (broken) return;
      try {
        const dt = lastNow < 0 ? 0 : Math.min(0.1, (now - lastNow) / 1000);
        lastNow = now;
        if (freezeWanted !== null) { frozen = freezeWanted; freezeWanted = null; stats.frozen = frozen; }
        if (!frozen) t += dt;
        U.uT.value = t;
        const key = `${st.worldV}|${st.seed}|${st.mapId}`;
        if (key !== fieldKey) {
          fieldKey = key;
          const env = mistEnv(st);
          field = env ? waterField(env) : null;
          nearAt = { x: 1e9, z: 1e9 };
        }
        if (field && Math.hypot(cam.x - nearAt.x, cam.z - nearAt.z) > 8) {
          near = sheetsNear(field, cam.x, cam.z);
          nearAt = { x: cam.x, z: cam.z };
        }
        stats.water = near.length;
        const tod = st.timeOfDay ?? 0.5;
        const weather = (st.weather ?? 'clear') as Weather;
        const season = (st.season ?? 'wet') as Season;
        const low = st.quality === 'low';
        camera.getWorldDirection(fwd);
        // QA queue
        while (queue.length) {
          const q = queue.shift()!;
          const p = q.at ?? spotAhead(cam);
          if (!p) continue;
          stats.last = `${q.kind} ${p.x.toFixed(1)},${p.z.toFixed(1)} d=${Math.hypot(p.x - cam.x, p.z - cam.z).toFixed(1)}`;
          if (q.kind === 'rise') rise(p);
          else if (q.kind === 'leap') leap(p);
          else fly(p, 600);
        }
        if (!frozen && near.length && field) {
          const k = low ? 0.5 : 1;
          if (t >= nextRise) {
            if (nextRise > 0) { const p = pickSpot(field, near, cam.x, cam.z, rand); if (p) rise(p); }
            nextRise = t + nextGap(riseRate(tod, weather) * k, rand);
          }
          if (t >= nextLeap) {
            if (nextLeap > 0) { const p = pickSpot(field, near, cam.x, cam.z, rand); if (p) leap(p); }
            nextLeap = t + nextGap(leapRate(tod, weather) * k, rand);
          }
          const want = Math.round(flyK(tod, weather, season) * (low ? 1 : WL.flies));
          let alive = 0;
          for (let i = WL.rings + WL.fish; i < n; i++) if (ends[i]! > t) alive++;
          if (alive < want && rand() < dt * 0.25) {
            const p = pickSpot(field, near, cam.x, cam.z, rand);
            if (p && nearShore(field, p)) fly(p);
          }
        } else if (!near.length) { nextRise = Math.min(nextRise, t + 1); nextLeap = Math.min(nextLeap, t + 1); }
        let live = 0;
        for (let i = 0; i < n; i++) if (ends[i]! > t && aP.getW(i) <= t + 2) live++;
        stats.live = live;
        mesh.visible = live > 0;
        if (mesh.visible) {
          const fog = scene.fog as THREE.FogExp2 | null;
          if (fog) U.uSky.value.copy(fog.color);
          const s = Math.sin((tod - 0.25) * Math.PI * 2);
          U.uLight.value = 0.22 + 0.78 * Math.min(1, Math.max(0, s * 3 + 0.25));
        }
      } catch (err) {
        broken = true;
        mesh.visible = false;
        console.warn('[waterlife] disabled', err);
      }
    },
  };
}
