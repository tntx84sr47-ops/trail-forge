import * as THREE from 'three';
import { windU } from './wind';
import {
  SHOWER,
  SHOWER_LANES,
  type Season,
  type ShowerPlan,
  type Weather,
  farShowersOff,
  flashLight,
  nightK,
  showerDrift,
  showerFade,
  showerPlan,
  showerSky,
} from './far-showers-model';

/**
 * GFX-FAR-SHOWERS (LIVEOPS) — rain on the horizon in the wet season, silent flashes in it at night. Up to 3 showers, 1
 * instanced draw: each a patch of the 650 m shell round the camera (behind the hills: depth-tested), a dark ragged cloud
 * base over grey falling streaks, tinted from the live fog colour so it sits in the same haze as the land.
 * `?farshowers=0` off; `window.__tfFarShowers` = {stats, force()}.
 */

const VERT = /* glsl */ `
attribute vec4 aP;  // az, base elevation, width, seed
attribute vec4 aQ;  // fade*strength, flash, 0, 0
uniform float uDist, uBottom, uTop;
varying vec2 vUv;
varying float vSeed, vA, vFlash, vBase;
void main(){
  float az = aP.x + position.x*aP.z;
  float top = aP.y + uTop;
  float el = mix(uBottom, top, position.y);
  vec3 dir = vec3(cos(el)*cos(az), sin(el), cos(el)*sin(az));
  vUv = vec2(position.x, position.y);
  vBase = (aP.y - uBottom)/(top - uBottom);   // where the cloud base is, in v
  vSeed = aP.w; vA = aQ.x; vFlash = aQ.y;
  gl_Position = projectionMatrix*viewMatrix*vec4(cameraPosition + dir*uDist, 1.);
}`;

const FRAG = /* glsl */ `
uniform vec3 uHaze, uWarm;
uniform float uT, uK, uLow;
varying vec2 vUv;
varying float vSeed, vA, vFlash, vBase;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)))*43758.5453); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f);
  return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1., 1.)), f.x), f.y); }
void main(){
  float x = vUv.x, y = vUv.y, s = vSeed*37.;
  // the cloud: a lumpy band from the base up, ragged underneath and at the ends
  float lump = n2(vec2(x*9. + s, uT*.01))*.6 + n2(vec2(x*23. + s*2., 3.))*.4;
  float baseY = vBase - .06 + lump*.09;
  // a heaped, rounded cloud with a flat, ragged base (cumulus over its own rain)
  float cy = (vBase + 1.)*.5, ry = (1. - vBase)*.62;
  float bumps = n2(vec2(x*6. + s, y*4.))*.55 + n2(vec2(x*15. - s, y*9. + 2.))*.45;
  float d = length(vec2(x/(.46*(.85 + .2*lump)), (y - cy)/ry));
  float cloud = (1. - smoothstep(.62, .98, d + (bumps - .5)*.45))*smoothstep(baseY - .02, baseY + .05, y);
  // the rain: a column under the base, leaning a little, its edges wavering, falling streaks in it
  float slant = (.08 + .1*(vSeed - .5))*(baseY - y);
  float hw = .36 + .07*sin(y*5. + s) + .06*n2(vec2(y*6., s));
  float col = 1. - smoothstep(hw*.55, hw, abs(x - slant));
  float streak = n2(vec2((x - slant)*70. + s, y*3. + uT*.9));
  float rain = col*(.55 + .45*streak)*smoothstep(-.02, .12, y)*(1. - smoothstep(baseY - .02, baseY + .03, y));
  rain *= .75 + .25*n2(vec2(x*5. + s, y*2. - uT*.05));   // denser and thinner sheets
  float a = max(cloud*.9, rain*.72)*vA*uK;
  if (a < .004) discard;
  float lit = smoothstep(baseY, 1., y)*(.6 + .4*bumps);   // sunlit tops, dark base
  vec3 haze = mix(uHaze, vec3(.62, .66, .74)*max(max(uHaze.r, uHaze.g), uHaze.b), .45);   // rain air is blue-grey
  vec3 cCloud = haze*(.36 + .45*lit) + uWarm*.2*uLow*lit;
  vec3 cRain = haze*.58 + uWarm*.1*uLow;
  vec3 c = mix(cRain, cCloud, smoothstep(.0, .5, cloud));
  c += vec3(.85, .88, 1.)*vFlash*(cloud*1.1 + rain*.4)*(.7 + .3*lump);
  gl_FragColor = vec4(c, min(a + vFlash*cloud*.3, .95));
  #include <colorspace_fragment>
}`;

type Lane = { plan: ShowerPlan | null; t0: number; az: number; flashAt: number; nextFlash: number; hold?: boolean };
type Stats = { off: boolean; showers: number; k: number; flashes: number; slot: number };

export type FarShowers = {
  stats: Stats;
  update(now: number, scene: THREE.Scene, st: { timeOfDay?: number; weather?: Weather; season?: Season; quality?: string }): void;
};

export function createFarShowers(scene: THREE.Scene): FarShowers {
  const off = typeof location !== 'undefined' && farShowersOff(location.search);
  const stats: Stats = { off, showers: 0, k: 0, flashes: 0, slot: -1 };
  let forced: { az: number; width?: number; base?: number; flash?: boolean } | null = null; // QA
  if (typeof window !== 'undefined')
    (window as unknown as { __tfFarShowers: unknown }).__tfFarShowers = { stats, force: (f: { az: number; width?: number; base?: number; flash?: boolean }) => (forced = f) };
  if (off) return { stats, update() {} };

  const n = SHOWER.lanes;
  const g = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(1, 1, 8, 4);
  quad.translate(0, 0.5, 0);
  g.index = quad.index;
  g.setAttribute('position', quad.getAttribute('position'));
  const aP = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage);
  const aQ = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aP', aP);
  g.setAttribute('aQ', aQ);
  g.instanceCount = n;
  const U = {
    uDist: { value: SHOWER.dist },
    uBottom: { value: SHOWER.elBottom },
    uTop: { value: SHOWER.topExtra },
    uHaze: { value: new THREE.Color(0.7, 0.75, 0.8) },
    uWarm: { value: new THREE.Color(1, 0.7, 0.45) },
    uT: { value: 0 },
    uK: { value: 0 },
    uLow: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const mesh = new THREE.Mesh(g, mat);
  mesh.name = 'far-showers';
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.visible = false;
  mesh.renderOrder = 1;
  mesh.raycast = () => {};
  scene.add(mesh);

  const lanes: Lane[] = Array.from({ length: n }, () => ({ plan: null, t0: 0, az: 0, flashAt: -1e9, nextFlash: Infinity }));
  let slotNow = -1;
  let k = 0,
    lastSec = -1;
  let broken = false;

  return {
    stats,
    update(now, sc, st) {
      if (broken) return;
      try {
        const sec = now / 1000;
        const dt = lastSec < 0 ? 0 : Math.min(0.25, sec - lastSec);
        lastSec = sec;
        U.uT.value = sec % 3600;
        const weather = (st.weather ?? 'clear') as Weather;
        const season = (st.season ?? 'wet') as Season;
        const tod = st.timeOfDay ?? 0.5;
        const nl = SHOWER_LANES[(st.quality ?? 'high') as keyof typeof SHOWER_LANES] ?? 3;
        k += (showerSky(weather) - k) * Math.min(1, dt / 8); // the rain arriving here takes the far showers away
        const fog = sc.fog as THREE.FogExp2 | null;
        if (fog?.color) (U.uHaze.value as THREE.Color).copy(fog.color);
        const ang = (tod - 0.25) * Math.PI * 2;
        const day = Math.max(0, Math.sin(ang));
        U.uLow.value = day > 0.02 ? 1 - Math.min(1, day / 0.35) : 0;
        const night = nightK(tod);

        const slot = Math.floor(sec / SHOWER.slotS);
        if (forced) {
          const f = forced;
          forced = null;
          lanes[0] = { plan: { az: f.az, width: f.width ?? 0.3, base: f.base ?? 0.15, life: 1e6, seed: 0.41, strength: 1, delay: 0 }, t0: sec - 500, az: f.az, flashAt: -1e9, nextFlash: Infinity, hold: !!f.flash }; // QA: hold = a flash frozen at its peak
          k = 1;
          slotNow = slot;
        } else if (slot !== slotNow) {
          slotNow = slot;
          for (let i = 0; i < n; i++) {
            const L = lanes[i]!;
            if (L.plan && sec - L.t0 < L.plan.life) continue;
            L.plan = i < nl ? showerPlan(slot, i, season, weather) : null;
            if (L.plan) {
              L.t0 = slot * SHOWER.slotS + L.plan.delay;
              L.az = L.plan.az;
              L.nextFlash = Infinity;
            }
          }
        }
        stats.slot = slot;
        let live = 0;
        const wx = windU.dir.value.x,
          wz = windU.dir.value.y,
          speed = 4 + 10 * Math.min(1.5, windU.str.value);
        for (let i = 0; i < n; i++) {
          const L = lanes[i]!;
          let a = 0,
            fl = 0;
          if (L.plan) {
            const t = sec - L.t0;
            a = showerFade(t, L.plan.life) * L.plan.strength;
            L.az += showerDrift(L.az, wx, wz, speed) * dt;
            if (night > 0.5 && season === 'wet' && a > 0.3) {
              if (!Number.isFinite(L.nextFlash)) L.nextFlash = sec + (-Math.log(Math.max(1e-6, Math.random())) * 60) / SHOWER.flashPerMin;
              if (sec >= L.nextFlash) {
                L.flashAt = sec;
                L.nextFlash = Infinity;
                stats.flashes++;
              }
            }
            fl = L.hold ? 1 : flashLight(sec - L.flashAt);
            aP.setXYZW(i, L.az, L.plan.base, L.plan.width, L.plan.seed);
          }
          aQ.setXYZW(i, a, fl, 0, 0);
          if (a > 0.01) live++;
        }
        aP.needsUpdate = aQ.needsUpdate = true;
        U.uK.value = k;
        mesh.visible = live > 0 && k > 0.01;
        stats.showers = mesh.visible ? live : 0;
        stats.k = Math.round(k * 100) / 100;
      } catch (err) {
        broken = true;
        mesh.visible = false;
        console.warn('[farshowers] disabled', err);
      }
    },
  };
}
