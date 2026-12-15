import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { addHabitatKeepOut } from './habitat-budget';
import { BUILT_FIRE, EMBER_COUNT, FLAME_CARDS, SMOKE_COUNT, fireFxOff, particleSeeds, smokeLight } from './campfire-fx-model';

/**
 * GFX-CAMPFIRE-FX (LIVEOPS) — the home campfire as a living fire instead of an orange cone + 4 grey balls.
 *  - flame: 4 tongues as camera-facing cards (around Y) with an animated value-noise flame shader, additive,
 *    hot white-yellow heart → orange → deep red tips; ONE draw call;
 *  - embers: 42 sparks rising, swirling, blinking and dying above the flame (GPU-animated Points, 1 draw);
 *  - smoke: 16 soft rotating puffs that rise, grow, drift and fade, grey by day / dark and fire-lit at night (1 draw);
 *  - char logs: a 4-log teepee (lit, shadowed, fogged MeshStandardMaterial) whose inner ends glow and breathe (1 draw).
 * 5 objects → 4 (measured same-frame: old 4–7 calls, new 4–6 incl. the shadow pass), no extra lights, no textures, no per-frame CPU work besides 3 uniform writes in onBeforeRender.
 * The flame keeps the name 'flame' so main.ts still drives the point-light flicker and the screen glow from it.
 */

const shared = { uTime: { value: 0 }, uPx: { value: 600 }, uLight: { value: 1 } };
const bufSize = new THREE.Vector2();
let sun: THREE.DirectionalLight | null | undefined;

function tick(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): void {
  shared.uTime.value = (performance.now() / 1000) % 3600;
  renderer.getDrawingBufferSize(bufSize);
  shared.uPx.value = bufSize.y * 0.5 * ((camera as THREE.PerspectiveCamera).projectionMatrix?.elements[5] ?? 1.7);
  if (sun === undefined) {
    sun = null;
    scene.traverse((o) => {
      const l = o as THREE.DirectionalLight;
      if (!sun && l.isDirectionalLight && l.castShadow) sun = l;
    });
  }
  shared.uLight.value = sun ? smokeLight(sun.intensity) : 1;
}

const NOISE = /* glsl */ `
float tfH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float tfN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(tfH(i),tfH(i+vec2(1.,0.)),f.x),mix(tfH(i+vec2(0.,1.)),tfH(i+vec2(1.,1.)),f.x),f.y);}
float tfF(vec2 p){float v=0.,a=.5;for(int i=0;i<3;i++){v+=a*tfN(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}
`;

const FLAME_VERT = /* glsl */ `
attribute vec4 aCard;
uniform float uTime;
varying vec2 vUv;
varying float vSeed;
void main(){
  vUv = uv; vSeed = aCard.w;
  vec3 c = (modelMatrix*vec4(0.,0.,0.,1.)).xyz;
  float sx = length(modelMatrix[0].xyz), sy = length(modelMatrix[1].xyz);
  vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  r = normalize(vec3(r.x, 0., r.z) + vec3(1e-5, 0., 0.));
  float h = position.y;
  float x = (position.x*aCard.y + aCard.x) * sx;
  x += sin(uTime*1.7 + aCard.w*6.3)*0.07*h*h*sx;
  vec3 w = c + r*x + vec3(0., h*aCard.z*sy, 0.);
  gl_Position = projectionMatrix*viewMatrix*vec4(w,1.);
}`;

const FLAME_FRAG = /* glsl */ `
uniform float uTime;
varying vec2 vUv;
varying float vSeed;
${NOISE}
void main(){
  vec2 uv = vUv; float t = uTime;
  float n = tfF(vec2(uv.x*3. + vSeed*7.1, uv.y*2.4 - t*2.4));
  float n2 = tfN(vec2(uv.x*7. - vSeed*3.3, uv.y*5. - t*4.1));
  float x = (uv.x - .5)*2. + (n - .5)*.75*uv.y;
  float prof = 1. - smoothstep(0., 1., abs(x)/mix(.72, .12, uv.y));
  float f = prof*(1. - uv.y*.8) - (n2*.5 + n*.3)*uv.y*1.15;
  f *= smoothstep(0., .14, uv.y);
  float a = smoothstep(.02, .3, f);
  if (a < .004) discard;
  float heat = smoothstep(0., .62, f)*(.75 + .5*vSeed);
  vec3 col = mix(vec3(.45,.04,.0), vec3(1.,.32,.03), smoothstep(0., .35, heat));
  col = mix(col, vec3(1.,.66,.2), smoothstep(.35, .7, heat));
  col = mix(col, vec3(1.,.9,.66), smoothstep(.78, 1.05, heat));
  gl_FragColor = vec4(col*.8, a*.9);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const EMBER_VERT = /* glsl */ `
attribute vec4 aSeed;
uniform float uTime, uPx, uScale;
varying float vA, vHot;
void main(){
  float life = fract(uTime*(.28 + aSeed.y*.22) + aSeed.x);
  float ang = aSeed.z*6.2832 + uTime*(.6 + aSeed.w);
  float r = .06 + .2*aSeed.w + life*.3;
  vec3 p = vec3(cos(ang)*r*.6 + sin(uTime*1.3 + aSeed.z*9.)*.15*life, .3 + life*(1.6 + aSeed.y*1.4), sin(ang)*r*.6);
  vec4 mv = modelViewMatrix*vec4(p,1.);
  gl_Position = projectionMatrix*mv;
  float blink = .6 + .4*sin(uTime*(9. + aSeed.z*7.) + aSeed.x*20.);
  vA = (1. - life)*smoothstep(0., .08, life)*blink;
  vHot = 1. - life;
  gl_PointSize = clamp(uPx*uScale*(.028 + .02*aSeed.w)/max(.5, -mv.z), 1.5, 24.);
}`;

const EMBER_FRAG = /* glsl */ `
varying float vA, vHot;
void main(){
  float d = length(gl_PointCoord - .5)*2.;
  float a = (1. - smoothstep(.15, 1., d))*vA;
  if (a < .01) discard;
  gl_FragColor = vec4(mix(vec3(1.,.28,.04), vec3(1.,.86,.5), vHot)*2.2, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const SMOKE_VERT = /* glsl */ `
attribute vec4 aSeed;
uniform float uTime, uPx, uScale;
varying float vA, vLife, vRot, vSeed;
void main(){
  float life = fract(uTime*(.085 + aSeed.y*.05) + aSeed.x);
  vec2 wind = vec2(.38, -.18) + .12*vec2(sin(uTime*.21), cos(uTime*.17));
  vec3 p = vec3((aSeed.z - .5)*.22 + sin(uTime*.5 + aSeed.w*6.3)*.2*life, 1.05 + life*3.8, (aSeed.w - .5)*.22);
  p.xz += wind*life*life*1.6;
  vec4 mv = modelViewMatrix*vec4(p,1.);
  gl_Position = projectionMatrix*mv;
  gl_PointSize = clamp(uPx*uScale*(.4 + life*1.7)/max(.5, -mv.z), 2., 220.);
  vA = smoothstep(0., .18, life)*(1. - life)*(1. - life);
  vLife = life; vSeed = aSeed.z*17.;
  vRot = aSeed.z*6.28 + uTime*.25*(aSeed.y - .5);
}`;

const SMOKE_FRAG = /* glsl */ `
uniform float uLight, uAlpha;
varying float vA, vLife, vRot, vSeed;
${NOISE}
void main(){
  vec2 q = gl_PointCoord - .5;
  float c = cos(vRot), s = sin(vRot);
  q = mat2(c, s, -s, c)*q;
  float n = tfF(q*3.2 + vSeed);
  float d = length(q)*2. + (n - .5)*.85;
  float a = min(.9, (1. - smoothstep(.05, 1., d))*vA*.36*uAlpha);
  if (a < .004) discard;
  vec3 col = mix(vec3(.36,.33,.31), vec3(.74,.74,.76), smoothstep(0., .6, vLife))*uLight;
  col += vec3(.55,.2,.04)*(1. - smoothstep(0., .3, vLife))*(1.2 - uLight);
  gl_FragColor = vec4(col*(.82 + .3*n), a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

let flameGeo: THREE.BufferGeometry | null = null;
let flameMat: THREE.ShaderMaterial | null = null;
const pointGeo = new Map<string, THREE.BufferGeometry>();
const pointMat = new Map<string, THREE.ShaderMaterial>();

/** Effects never cast: the builds sync sets castShadow on every mesh of a near building, so the setter is a no-op. */
function noShadow(o: THREE.Object3D): void {
  Object.defineProperty(o, 'castShadow', { get: () => false, set: () => {}, configurable: true });
  o.raycast = () => {};
}

function flameMesh(): THREE.Mesh {
  if (!flameGeo) {
    const parts = FLAME_CARDS.map(([x, w, h, seed]) => {
      const g = new THREE.PlaneGeometry(1, 1, 1, 1);
      g.translate(0, 0.5, 0);
      g.deleteAttribute('normal');
      const card = new Float32Array(4 * 4);
      for (let i = 0; i < 4; i++) card.set([x, w, h, seed], i * 4);
      g.setAttribute('aCard', new THREE.BufferAttribute(card, 4));
      return g;
    });
    flameGeo = mergeGeometries(parts, false)!;
    for (const p of parts) p.dispose();
    flameGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.7, 0), 1.3);
    flameMat = new THREE.ShaderMaterial({
      uniforms: { uTime: shared.uTime },
      vertexShader: FLAME_VERT,
      fragmentShader: FLAME_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
  }
  // own copy (16 vertices): world/builds.ts disposes the geometry of every mesh of a dropped building
  const m = new THREE.Mesh(flameGeo.clone(), flameMat!);
  m.name = 'flame';
  m.position.y = 0.06;
  m.renderOrder = 2;
  m.onBeforeRender = tick as never;
  noShadow(m);
  return m;
}

function particles(name: string, count: number, salt: number, vert: string, frag: string, additive: boolean, sphere: THREE.Sphere, scale: number, alpha = 1): THREE.Points {
  let geo = pointGeo.get(name);
  if (!geo) {
    geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(particleSeeds(count, salt), 4));
    geo.boundingSphere = sphere;
    pointGeo.set(name, geo);
  }
  const key = `${name}@${scale}@${alpha}`;
  let mat = pointMat.get(key);
  if (!mat) {
    // one material per (kind, scale): same GLSL → three reuses the compiled program; only uScale differs
    mat = new THREE.ShaderMaterial({
      uniforms: { uTime: shared.uTime, uPx: shared.uPx, uLight: shared.uLight, uScale: { value: scale }, uAlpha: { value: alpha } },
      vertexShader: vert,
      fragmentShader: frag,
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    pointMat.set(key, mat);
  }
  const p = new THREE.Points(geo, mat);
  p.name = name;
  p.raycast = () => {};
  p.onBeforeRender = tick as never;
  return p;
}

/** Flame + embers + smoke (3 draws) at `scale` (1 = the home campfire, 1.35 m flame). Shares geometry and programs. */
export function createFireFx(scale = 1): THREE.Group {
  const g = new THREE.Group();
  g.name = 'fire-fx';
  const smoke = particles('campfire-smoke', SMOKE_COUNT, 23, SMOKE_VERT, SMOKE_FRAG, false, new THREE.Sphere(new THREE.Vector3(0.6, 3, 0), 3.4), scale);
  smoke.renderOrder = 1;
  const embers = particles('campfire-embers', EMBER_COUNT, 7, EMBER_VERT, EMBER_FRAG, true, new THREE.Sphere(new THREE.Vector3(0, 1.6, 0), 1.9), scale);
  embers.renderOrder = 3;
  g.add(flameMesh(), embers, smoke);
  g.scale.setScalar(scale);
  return g;
}

/** GFX-WOODCRAFT: the campfire's smoke alone (1 draw) at `scale` and `alpha` × its density, for a charcoal kiln. */
export function createSmokeFx(scale = 1, alpha = 1): THREE.Points {
  const smoke = particles('campfire-smoke', SMOKE_COUNT, 23, SMOKE_VERT, SMOKE_FRAG, false, new THREE.Sphere(new THREE.Vector3(0.6, 3, 0), 3.4), scale, alpha);
  smoke.renderOrder = 1;
  smoke.scale.setScalar(scale);
  return smoke;
}

function charLogs(): THREE.Mesh {
  const parts: THREE.BufferGeometry[] = [];
  const hub = new THREE.Vector3(0, 0.16, 0);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    const g = new THREE.CylinderGeometry(0.05, 0.068, 0.78, 7, 3);
    g.rotateZ(i % 2 ? 1.33 : 1.38); // star fire: logs almost flat, inner ends raised into the flame
    g.rotateY(-a);
    g.translate(Math.cos(a) * 0.27, 0.13, Math.sin(a) * 0.27);
    g.deleteAttribute('uv');
    parts.push(g.index ? g.toNonIndexed() : g);
  }
  const geo = mergeGeometries(parts, false)!;
  for (const p of parts) p.dispose();
  const pos = geo.getAttribute('position');
  const glow = new Float32Array(pos.count),
    col = new Float32Array(pos.count * 3),
    v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const k = 1 - THREE.MathUtils.smoothstep(v.distanceTo(hub), 0.08, 0.42);
    glow[i] = k;
    const bark = 0.5 + 0.5 * Math.sin(v.x * 37 + v.z * 23 + v.y * 11); // irregular char streaks
    col.set([0.035 + 0.035 * bark, 0.025 + 0.02 * bark, 0.018 + 0.01 * bark], i * 3);
  }
  geo.setAttribute('aGlow', new THREE.BufferAttribute(glow, 1));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
  const base = THREE.Material.prototype.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    base.call(mat, sh, r); // keep the global atmosphere/fog patch (atmosphere.ts)
    sh.uniforms.uTime = shared.uTime;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aGlow;\nvarying float vGlow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nvarying float vGlow;')
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.,.28,.03)*vGlow*vGlow*(1.1 + .45*sin(uTime*2.7 + vViewPosition.x*7.) + .3*sin(uTime*6.1));',
      );
  };
  mat.customProgramCacheKey = () => 'tf-campfire-logs';
  const m = new THREE.Mesh(geo, mat);
  m.name = 'campfire-logs';
  m.castShadow = false; // tiny and glowing: a shadow-pass call would buy nothing (the stone ring still casts)
  m.receiveShadow = true;
  m.onBeforeRender = tick as never;
  return m;
}

/** Swap the old cone + smoke spheres of `fire` (the 'campfire' group from camp.ts) for the living fire. */
export function upgradeCampfire(fire: THREE.Object3D): void {
  // camp-props sits at the world origin, so the fire's local position is its world position.
  addHabitatKeepOut(fire.position.x, fire.position.z, 0.95); // no grass tuft growing out of the flames (old look too)
  if (typeof location !== 'undefined' && fireFxOff(location.search)) return;
  const old = fire.children.filter((c) => c.name === 'flame' || c.name.startsWith('smoke-'));
  for (const o of old) {
    fire.remove(o);
    const m = o as THREE.Mesh;
    m.geometry?.dispose();
    (m.material as THREE.Material)?.dispose();
  }
  fire.add(charLogs(), createFireFx(1));
}

/** GFX-BUILT-FIRE hook for world/builds.ts playerMesh: a finished built campfire burns like the home one (3 draws). */
export function attachBuiltFire(mesh: THREE.Object3D, b: { id: string; x: number; z: number }, partial: boolean): void {
  if (b.id !== 'campfire' || partial) return;
  if (typeof location !== 'undefined' && fireFxOff(location.search)) return;
  addHabitatKeepOut(b.x, b.z, BUILT_FIRE.keepOut);
  const fx = createFireFx(BUILT_FIRE.scale);
  fx.position.y = BUILT_FIRE.y;
  fx.name = 'built-fire-fx';
  mesh.add(fx);
}
