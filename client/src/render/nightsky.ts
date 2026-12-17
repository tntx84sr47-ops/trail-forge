import * as THREE from 'three';
import type { GameState } from '@shared/types.ts';
import { illum, moonAge } from './moon-model';
import { GAL_CENTRE, GAL_POLE, NIGHT, PLANETS, type Weather, apply, bvColor, limitMag, milkyK, nightskyOff, outerPlanet, realskyOff, skyCatalogue, skyMatrix, sunSin, venusDir, venusElong, venusVis } from './nightsky-model';

/**
 * GFX-NIGHTSKY (LIVEOPS) — N1 crisp stars (real brightness spread and colours, twinkling low down), N2 the Milky Way
 * with its dust lanes, N3 the sky turning through the night; stars come out brightest first, the moon / fog wash out the
 * faint ones, nothing in rain or storm. Two draws beyond the far mountain rings (depth-tested, so hills and trees hide
 * them), only at night; 0 lights. Low: the 1/3 brightest stars, no Milky Way. `?nightsky=0` off;
 * `window.__tfNightsky` = {stats, force({lim, milky})}.
 */

const STAR_VERT = /* glsl */ `
attribute float aMag;
attribute float aSeed;
attribute vec3 aCol;
uniform mat3 uSky;
uniform vec3 uMoon;
uniform float uR, uLim, uPx, uT, uK, uGlare, uTw;
varying vec3 vCol;
varying float vA;
void main(){
  vec3 d = normalize(uSky*position);
  float lim = uLim - uGlare*smoothstep(.86, .995, dot(d, uMoon)); // the moon's glare hides the faint ones near it
  float vis = clamp((lim - aMag)/1.2, 0., 1.);
  float ext = smoothstep(-.01, .16, d.y); // thick air near the horizon
  float tw = (.06 + .5*(1. - smoothstep(.05, .6, d.y)))*uTw; // twinkle: steady overhead, strong low down; planets never
  float f = 1. + tw*sin(uT*(5. + aSeed*9.) + aSeed*60.)*sin(uT*(2.3 + aSeed*4.) + aSeed*17.);
  vA = clamp(.12 + (6. - aMag)*.17, 0., 1.)*vis*ext*f*uK;
  vCol = aCol;
  if (vA < .01) { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 0.; return; }
  gl_Position = projectionMatrix*viewMatrix*vec4(cameraPosition + d*uR, 1.);
  gl_PointSize = (2.4 + max(0., 4.5 - aMag)*1.3 + max(0., -aMag)*2.2)*uPx; // bright stars and planets stand out
}`;

const STAR_FRAG = /* glsl */ `
varying vec3 vCol;
varying float vA;
void main(){
  vec2 q = gl_PointCoord - .5;
  float r2 = dot(q, q)*4.;
  float a = vA*(exp(-r2*9.) + .22*exp(-r2*4.)); // a core and a soft glow, both ~0 at the sprite's edge (no squares)
  if (a < .0005) discard;
  gl_FragColor = vec4(vCol*a, 1.); // additive light
  #include <colorspace_fragment>
}`;

const MW_VERT = /* glsl */ `
uniform float uR;
varying vec3 vDir;
void main(){
  vDir = normalize(position);
  gl_Position = projectionMatrix*viewMatrix*vec4(cameraPosition + vDir*uR, 1.);
}`;

const v3 = (v: readonly number[]) => `vec3(${v.map((x) => x.toFixed(5)).join(', ')})`;
const GX = (() => {
  const c = GAL_CENTRE, p = GAL_POLE, k = c[0] * p[0] + c[1] * p[1] + c[2] * p[2];
  const x = [c[0] - k * p[0], c[1] - k * p[1], c[2] - k * p[2]], l = Math.hypot(x[0]!, x[1]!, x[2]!);
  return x.map((v) => v / l);
})();

const MW_FRAG = /* glsl */ `
uniform mat3 uSkyT;
uniform float uMilky;
varying vec3 vDir;
const vec3 GP = ${v3(GAL_POLE)};
const vec3 GX = ${v3(GX)};
float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7)))*43758.5453); }
float vn(vec3 p){
  vec3 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p){ return .5*vn(p) + .25*vn(p*2.03) + .125*vn(p*4.01) + .0625*vn(p*8.07); }
void main(){
  vec3 w = normalize(vDir);
  float ext = smoothstep(.0, .25, w.y);
  if (ext <= 0.) discard;
  vec3 c = uSkyT*w; // the celestial direction
  float b = asin(clamp(dot(c, GP), -1., 1.));
  vec3 gy = cross(GP, GX);
  float l = atan(dot(c, gy), dot(c, GX));
  float n = fbm(c*7.);
  float wid = .1 + .09*exp(-l*l/.5) + .04*(n - .5);
  float band = exp(-b*b/(wid*wid))*(.3 + .7*exp(-l*l/.8));
  // star clouds: clumpy brightness along the band
  band *= pow(.3 + 1.2*fbm(c*16. + 3.1), 1.6);
  // the dark rift and dust lanes, along the middle toward the centre
  float lane = (b - .012 - .035*sin(l*2.6 + 1.) - .03*(n - .5))/(.022 + .025*n);
  float rift = exp(-lane*lane)*smoothstep(1.6, .1, abs(l + .35));
  float dust = smoothstep(.45, .75, fbm(c*11. + 7.))*exp(-b*b/.012);
  band *= (1. - .8*rift)*(1. - .5*dust);
  float a = band*uMilky*ext*.16;
  if (a < .00005) discard;
  vec3 col = mix(vec3(.78, .84, 1.), vec3(1., .9, .76), exp(-l*l/.6));
  gl_FragColor = vec4(col*a, 1.); // additive light
  #include <colorspace_fragment>
}`;

type Stats = { off: boolean; lim: number; milky: number; stars: number; draws: number; real: boolean };
type Force = { lim?: number; milky?: number } | null;

export type Nightsky = { stats: Stats; update(st: GameState): void };

export function createNightsky(scene: THREE.Scene): Nightsky {
  const off = typeof location !== 'undefined' && nightskyOff(location.search);
  const stats: Stats = { off, lim: -9, milky: 0, stars: 0, draws: 0, real: true };
  let forced: Force = null;
  if (typeof window !== 'undefined') (window as unknown as { __tfNightsky: unknown }).__tfNightsky = { stats, force: (f: Force) => (forced = f) };
  if (off) return { stats, update() {} };

  // N1 the catalogue, brightest first (Low draws the first third); GFX-REALSKY: the real stars + a faint seeded fill
  const real = !(typeof location !== 'undefined' && realskyOff(location.search));
  const cat = skyCatalogue(NIGHT.stars, real).sort((a, b) => a.mag - b.mag);
  const pos = new Float32Array(cat.length * 3), col = new Float32Array(cat.length * 3), mag = new Float32Array(cat.length), seed = new Float32Array(cat.length);
  cat.forEach((s, i) => {
    pos.set(s.d, i * 3);
    col.set(s.col, i * 3);
    mag[i] = s.mag;
    seed[i] = s.seed;
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aCol', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aMag', new THREE.BufferAttribute(mag, 1));
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const sky = new THREE.Matrix3(), skyT = new THREE.Matrix3();
  const SU = { uSky: { value: sky }, uMoon: { value: new THREE.Vector3(0, 1, 0) }, uR: { value: 1500 }, uLim: { value: -9 }, uPx: { value: 1 }, uT: { value: 0 }, uK: { value: 1 }, uGlare: { value: 1.6 }, uTw: { value: 1 } };
  const starMat = new THREE.ShaderMaterial({ uniforms: SU, vertexShader: STAR_VERT, fragmentShader: STAR_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const stars = new THREE.Points(g, starMat);
  // GFX-REALSKY R2 the planets: the star shader with world directions (identity sky) and no twinkle
  const PN = 1 + PLANETS.outer.length;
  const pg = new THREE.BufferGeometry();
  const pPos = new THREE.BufferAttribute(new Float32Array(PN * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const pMag = new THREE.BufferAttribute(new Float32Array(PN), 1).setUsage(THREE.DynamicDrawUsage);
  const pCol = new THREE.BufferAttribute(new Float32Array(PN * 3), 3);
  const pCols = [bvColor(PLANETS.venus.bv), ...PLANETS.outer.map((q) => bvColor(q.bv))];
  pCols.forEach((c, i) => pCol.setXYZ(i, c[0], c[1], c[2]));
  pg.setAttribute('position', pPos);
  pg.setAttribute('aMag', pMag);
  pg.setAttribute('aCol', pCol);
  pg.setAttribute('aSeed', new THREE.BufferAttribute(new Float32Array(PN), 1));
  const PU = { ...SU, uSky: { value: new THREE.Matrix3() }, uTw: { value: 0 } };
  const planets = new THREE.Points(pg, new THREE.ShaderMaterial({ uniforms: PU, vertexShader: STAR_VERT, fragmentShader: STAR_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  const MU = { uR: { value: 1520 }, uSkyT: { value: skyT }, uMilky: { value: 0 } };
  const mwMat = new THREE.ShaderMaterial({ uniforms: MU, vertexShader: MW_VERT, fragmentShader: MW_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide, fog: false });
  const milky = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 24, 0, Math.PI * 2, 0, Math.PI * 0.55), mwMat);
  for (const [m, name] of [[stars, 'nightsky-stars'], [milky, 'nightsky-milkyway'], [planets, 'nightsky-planets']] as const) {
    m.name = name;
    m.frustumCulled = false;
    m.castShadow = m.receiveShadow = false;
    m.visible = false;
    m.renderOrder = -1;
    m.raycast = () => {};
    scene.add(m);
  }
  const far = (cam: THREE.Camera) => Math.min(1540, ((cam as THREE.PerspectiveCamera).far ?? 1600) * 0.96);
  stars.onBeforeRender = (r, _s, cam) => {
    SU.uR.value = far(cam) * 0.97;
    SU.uPx.value = r.getPixelRatio();
  };
  planets.onBeforeRender = stars.onBeforeRender;
  milky.onBeforeRender = (_r, _s, cam) => {
    MU.uR.value = far(cam) * 0.985;
  };
  const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
  let broken = false;
  return {
    stats,
    update(st) {
      if (broken) return;
      try {
        const tod = st.timeOfDay ?? 0.5;
        const weather = (st.weather ?? 'clear') as Weather;
        const moonUp = sunSin(tod) < 0; // the game's moon is up all night
        const ml = illum(moonAge(st.simTime ?? 0)); // GFX-MOON: dark new-moon nights show the most stars
        let lim = limitMag(tod, weather, moonUp, ml);
        let mk = milkyK(tod, weather, moonUp, ml);
        if (forced) {
          lim = forced.lim ?? lim;
          mk = forced.milky ?? mk;
        }
        const low = st.quality === 'low';
        const m = skyMatrix(tod, NIGHT.lat, (st.simTime ?? 0) / PLANETS.daySec); // GFX-REALSKY: the sky of this time of year
        sky.set(m[0]!, m[1]!, m[2]!, m[3]!, m[4]!, m[5]!, m[6]!, m[7]!, m[8]!);
        skyT.copy(sky).transpose();
        // the moon, as sky.ts places it (opposite the sun, held above the horizon)
        const a = (tod - 0.25) * Math.PI * 2;
        SU.uMoon.value.set(-Math.cos(a) * 180, Math.max(40, -Math.sin(a) * 162 + 30), -Math.sin(a * 0.35) * 40).normalize();
        if (!moonUp) SU.uMoon.value.set(0, -1, 0);
        SU.uLim.value = lim;
        SU.uGlare.value = 0.4 + 1.2 * ml;
        SU.uT.value = (performance.now() - t0) / 1000;
        MU.uMilky.value = low ? 0 : mk;
        const n = low ? Math.round(NIGHT.starsLow) : cat.length;
        g.setDrawRange(0, n);
        stars.visible = lim > NIGHT.magMin;
        // R2 Venus by the sun's path (where the sun was / will be), the outer planets among the stars
        if (real) {
          const el = venusElong(st.simTime ?? 0);
          const v = venusDir(tod, st.simTime ?? 0);
          pPos.setXYZ(0, v[0], v[1], v[2]);
          pMag.setX(0, PLANETS.venus.mag + 6 * (1 - venusVis(el))); // near the sun: lost in its glare
          PLANETS.outer.forEach((q, i) => {
            const w = apply(m, outerPlanet(i, st.simTime ?? 0));
            pPos.setXYZ(i + 1, w[0], w[1], w[2]);
            pMag.setX(i + 1, q.mag);
          });
          pPos.needsUpdate = pMag.needsUpdate = true;
          planets.visible = lim > PLANETS.venus.mag;
        }
        milky.visible = MU.uMilky.value > 0.01;
        stats.lim = Math.round(lim * 100) / 100;
        stats.milky = Math.round(MU.uMilky.value * 100) / 100;
        stats.stars = stars.visible ? n : 0;
        stats.draws = (stars.visible ? 1 : 0) + (milky.visible ? 1 : 0) + (planets.visible ? 1 : 0);
        stats.real = real;
      } catch (err) {
        broken = true;
        stars.visible = milky.visible = planets.visible = false;
        console.warn('[nightsky] disabled', err);
      }
    },
  };
}
