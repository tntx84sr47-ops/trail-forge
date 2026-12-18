/**
 * GFX-SHOREMIRROR (LIVEOPS) — «the banks mirrored in the lake». Rules and numbers: shoremirror-model.ts.
 * A top-down bake of the land round the lake (orthographic colour + depth, 256², done near the lake in clear daylight,
 * again at most every 90 s, right after a frame so it never shows) gives heights and colours. One overlay draw on the
 * lake (its geometry, depth texture and swell by reference, as GFX-CATSPAWS; terrain.ts untouched) follows each pixel's
 * reflected ray over it and lays the bank's colour on the water by the Fresnel law, under the gust patches.
 * Hidden on Low and with the battery saver. `?shoremirror=0` off; `window.__tfShoremirror` = {stats, bake(), dbg(k)}.
 */
import * as THREE from 'three';
import type { GameState } from '@shared/types.ts';
import { fx } from './fx.ts';
import { windU } from './wind.ts';
import { CATSPAWS_GLSL } from './catspaws-model';
import { SHOREMIRROR_GLSL, SM, lightScale, shoremirrorOff, tilt, wantBake } from './shoremirror-model';

const VERT = /* glsl */ `
uniform float uTime, uQ, uRain;
varying vec3 vW;
void main(){
  vec4 wp = modelMatrix*vec4(position, 1.);
  if (uQ > 1.5) {
    float w = sin(wp.x*.23 + uTime*.9)*.5 + sin(wp.z*.31 - uTime*.7 + wp.x*.1)*.5;
    wp.y += w*(.035 + uRain*.03); // the lake's own swell (terrain.ts WATER_VERT)
  }
  vW = wp.xyz;
  gl_Position = projectionMatrix*viewMatrix*wp;
}`;

const FRAG = /* glsl */ `
${CATSPAWS_GLSL}
uniform sampler2D uDepth, uBakeC, uBakeD;
uniform vec4 uRect, uBox;
uniform vec2 uNF, uDir;
uniform float uTime, uWaterY, uK, uLight, uFogD, uTilt, uTravel, uThr, uShare;
varying vec3 vW;
vec3 smDecode(vec3 c){ return mix(c/12.92, pow((c + .055)/1.055, vec3(2.4)), step(vec3(.04045), c)); }
float smH(vec2 q){
  vec2 uv = vec2((q.x - uBox.x)/uBox.z, 1. - (q.y - uBox.y)/uBox.z);
  if (uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1.) return -1e3;
  float d = texture2D(uBakeD, uv).r;
  return uBox.w - (uNF.x + d*(uNF.y - uNF.x)) - uWaterY;
}
${SHOREMIRROR_GLSL}
void main(){
  vec2 duv = (vW.xz - uRect.xy)/uRect.z;
  float depth = texture2D(uDepth, duv).r*12.;
  if (depth < .004) discard;
  vec3 toC = cameraPosition - vW;
  float dist = length(toC);
  vec3 v = toC/dist;
  // ripples tilt the mirror: a calm base, more with wind and rain, most in a gust patch
  vec2 rel = vW.xz - (uRect.xy + uRect.z*.5);
  vec2 pp = vec2(dot(rel, uDir) - uTravel, dot(rel, vec2(-uDir.y, uDir.x)));
  float pt = uShare > .001 ? cwPatch(pp, uThr) : 0.;
  float tl = (uTilt + pt*${SM.tiltPatch.toFixed(3)})/(1. + dist/${SM.footM.toFixed(1)}); // finer than a pixel averages out
  vec2 q = vW.xz*vec2(.7, 1.9) + vec2(uTime*.35, -uTime*.6);
  vec2 g = vec2(cwNoise(q) - .5, cwNoise(q.yx*1.3 + 5.1) - .5)*2.*tl;
  vec3 n = normalize(vec3(-g.x, 1., -g.y));
  vec3 r = reflect(-v, n);
  if (r.y < .002) discard;
  float hl = length(r.xz);
  vec2 hd = r.xz/max(hl, 1e-4);
  float tanE = r.y/max(hl, 1e-4);
  vec2 tr = smTrace(vW.xz, hd, tanE, ${SM.edge.toFixed(4)} + tl);
  if (tr.y <= 0.) discard;
  float s = tr.x;
  vec2 hq = vW.xz + hd*s;
  vec3 col = smDecode(texture2D(uBakeC, vec2((hq.x - uBox.x)/uBox.z, 1. - (hq.y - uBox.y)/uBox.z)).rgb)*uLight; // already tone-mapped, as on the screen
  float cv = max(dot(n, v), 0.);
  float F = .02 + .98*pow(1. - cv, 5.);
  float path = dist + s/max(cos(atan(tanE)), .05);
  float a = tr.y*clamp(F + ${SM.fresAdd.toFixed(3)}, 0., 1.)*uK*${SM.gain.toFixed(3)}*smoothstep(0., .3, depth)*(1. - smoothstep(${SM.farLo.toFixed(1)}, ${SM.farHi.toFixed(1)}, path));
  a *= exp(-uFogD*uFogD*path*path);
  #ifdef SM_DBG
  a = 1.;
  #endif
  if (a < .003) discard;
  gl_FragColor = vec4(col, 1.);
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb*a, a);
}`;

type Stats = { warmMs: number; progNew: number; off: boolean; on: boolean; lake: boolean; baked: boolean; bakes: number; bakeMs: number; light: number; tilt: number; draws: number };

export type ShoreMirror = { stats: Stats; update(st: GameState, scene: THREE.Scene, renderer: THREE.WebGLRenderer): void };

/** Things that must not stand in the bake: the sky, the water itself, people, camera-centred shells, particles. */
const SKIP = new Set(['sky', 'lake', 'zodiacal', 'fogsky', 'fogwalk', 'catspaws', 'shoremirror', 'nightclouds', 'horizon',
  // and the low ground cover: at the bake's 1.3 m texels single blades and clumps read as speckled posts
  'grass', 'reeds', 'undergrowth', 'dewgrass', 'dewwebs', 'brook-reeds', 'tf-heather', 'tf-steppe']);

export function createShoreMirror(gust?: { uniforms: Record<string, THREE.IUniform> }): ShoreMirror {
  const off = typeof location !== 'undefined' && shoremirrorOff(location.search);
  const stats: Stats = { warmMs: 0, progNew: 0, off, on: false, lake: false, baked: false, bakes: 0, bakeMs: 0, light: 0, tilt: 0, draws: 0 };
  let force = false;
  const api: Record<string, unknown> = { stats, bake: () => { force = true; } };
  if (typeof window !== 'undefined') (window as unknown as { __tfShoremirror: unknown }).__tfShoremirror = api;
  if (off) return { stats, update() {} };

  const rt = new THREE.WebGLRenderTarget(SM.res, SM.res, { depthBuffer: true });
  // Marked like an XR target so three builds the scene's programs exactly as for the screen (its tone mapping and sRGB
  // output): no second compile of every material on the first bake. The colour is then stored as the encoded bytes
  // (plain RGBA8) and decoded in our shader.
  (rt as unknown as { isXRRenderTarget: boolean }).isXRRenderTarget = true;
  rt.texture.colorSpace = THREE.SRGBColorSpace;
  rt.texture.internalFormat = 'RGBA8';
  rt.texture.minFilter = rt.texture.magFilter = THREE.LinearFilter;
  rt.texture.generateMipmaps = false;
  rt.depthTexture = new THREE.DepthTexture(SM.res, SM.res);
  const cam = new THREE.OrthographicCamera(-SM.half, SM.half, SM.half, -SM.half, 1, SM.camAbove + SM.below);
  cam.up.set(0, 0, -1);

  const gu = gust?.uniforms ?? {};
  const U: Record<string, THREE.IUniform> = {
    uTime: fx.time, uQ: fx.waterQ, uRain: fx.rain,
    uDir: gu.uDir ?? windU.dir, uTravel: gu.uTravel ?? { value: 0 }, uThr: gu.uThr ?? { value: 1 }, uShare: gu.uShare ?? { value: 0 },
    uDepth: { value: null }, uRect: { value: new THREE.Vector4() },
    uBakeC: { value: rt.texture }, uBakeD: { value: rt.depthTexture },
    uBox: { value: new THREE.Vector4() }, uNF: { value: new THREE.Vector2(cam.near, cam.far) },
    uWaterY: { value: 0 }, uK: { value: 0 }, uLight: { value: 1 }, uFogD: { value: 0 }, uTilt: { value: SM.tiltBase },
  };
  const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, fog: false });
  mat.blending = THREE.CustomBlending;
  mat.blendSrc = THREE.OneFactor;
  mat.blendDst = THREE.OneMinusSrcAlphaFactor;
  let rdr: THREE.WebGLRenderer | null = null;
  api.dump = () => { // debug: the bake's colour as a data URL
    if (!rdr) return '';
    const px = new Uint8Array(SM.res * SM.res * 4);
    rdr.readRenderTargetPixels(rt, 0, 0, SM.res, SM.res, px);
    const c = document.createElement('canvas'); c.width = c.height = SM.res;
    const g = c.getContext('2d')!; const im = g.createImageData(SM.res, SM.res);
    for (let y = 0; y < SM.res; y++) im.data.set(px.subarray((SM.res - 1 - y) * SM.res * 4, (SM.res - y) * SM.res * 4), y * SM.res * 4);
    g.putImageData(im, 0, 0); return c.toDataURL();
  };
  api.dbg = (k: number) => { mat.defines = k ? { SM_DBG: k } : {}; mat.needsUpdate = true; };

  let mesh: THREE.Mesh | null = null;
  let surface: THREE.Mesh | null = null;
  let seekAt = 0;
  let bakedAt = -1e9;
  let bakeDay = 1;

  const attach = (s: THREE.Mesh) => {
    const su = (s.material as THREE.ShaderMaterial).uniforms;
    for (const k of ['uDepth', 'uRect']) if (su[k]) U[k] = su[k]!; // by reference
    mesh?.removeFromParent();
    mesh = new THREE.Mesh(s.geometry, mat);
    mesh.name = 'shoremirror';
    mesh.position.copy(s.position);
    mesh.position.y += 0.01;
    mesh.frustumCulled = false;
    mesh.renderOrder = s.renderOrder + 0.02; // over the lake, under the gust patches (CATSPAWS + 0.05)
    mesh.raycast = () => {};
    mesh.visible = false;
    s.parent!.add(mesh);
    surface = s;
    stats.baked = false;
    warm = 'no';
  };

  const place = (s: THREE.Mesh) => {
    const rect = U.uRect!.value as THREE.Vector4;
    const cx = rect.x + rect.z / 2, cz = rect.y + rect.z / 2, wy = s.position.y;
    cam.position.set(cx, wy + SM.camAbove, cz);
    cam.lookAt(cx, wy, cz);
    cam.updateMatrixWorld(true);
    return { cx, cz, wy };
  };
  const hide = (scene: THREE.Scene, s: THREE.Mesh) => {
    const hidden: THREE.Object3D[] = [];
    scene.traverse((o) => {
      const p = o as THREE.Points & THREE.Sprite & THREE.Line;
      const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
      const fx1 = m && !Array.isArray(m) && m.transparent && !m.depthWrite; // light effects (sun road, rays, halos, fog): not things
      if (o.visible && (SKIP.has(o.name) || o.name.startsWith('char-') || p.isPoints || p.isSprite || p.isLine || fx1 || o === s.parent)) hidden.push(o);
    });
    for (const o of hidden) o.visible = false;
    return hidden;
  };
  /** The first bake may meet materials the player's camera has not drawn yet: compile those in parallel first. */
  let warm: 'no' | 'busy' | 'yes' = 'no';
  const warmUp = (scene: THREE.Scene, renderer: THREE.WebGLRenderer, s: THREE.Mesh) => {
    warm = 'busy';
    place(s);
    const hidden = hide(scene, s);
    const prevRT = renderer.getRenderTarget();
    renderer.setRenderTarget(rt); // the programs are keyed by the target being drawn to
    let job: Promise<unknown>;
    try { job = renderer.compileAsync(scene, cam); } catch { job = Promise.resolve(); }
    renderer.setRenderTarget(prevRT);
    for (const o of hidden) o.visible = true;
    const t0 = performance.now();
    job.then(() => { warm = 'yes'; stats.warmMs = +(performance.now() - t0).toFixed(0); }, () => { warm = 'yes'; });
  };

  const bake = (scene: THREE.Scene, renderer: THREE.WebGLRenderer, s: THREE.Mesh) => {
    const t0 = performance.now();
    const { cx, cz, wy } = place(s);
    const hidden = hide(scene, s);
    const prevRT = renderer.getRenderTarget();
    const prevAuto = renderer.autoClear;
    const prevShadow = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false; // the shadows of the last frame are right for the land below
    renderer.autoClear = true;
    renderer.setRenderTarget(rt);
    const p0 = renderer.info.programs?.length ?? 0;
    renderer.render(scene, cam);
    stats.progNew = (renderer.info.programs?.length ?? 0) - p0;
    renderer.setRenderTarget(prevRT);
    renderer.autoClear = prevAuto;
    renderer.shadowMap.autoUpdate = prevShadow;
    for (const o of hidden) o.visible = true;
    (U.uBox!.value as THREE.Vector4).set(cx - SM.half, cz - SM.half, SM.half * 2, wy + SM.camAbove);
    U.uWaterY!.value = wy;
    bakeDay = fx.day.value;
    stats.baked = true;
    stats.bakes++;
    stats.bakeMs = +(performance.now() - t0).toFixed(1);
  };

  return {
    stats,
    update(st, scene, renderer) {
      rdr = renderer;
      const now = performance.now() / 1000;
      if (!surface || !surface.parent) {
        surface = null;
        if (mesh) mesh.visible = false;
        stats.lake = false;
        if (now < seekAt) return;
        seekAt = now + 2;
        const s = scene.getObjectByName('water-surface');
        if (!(s instanceof THREE.Mesh) || !(s.material instanceof THREE.ShaderMaterial) || !s.parent) return;
        attach(s);
      }
      stats.lake = true;
      const s = surface!;
      const allowed = !(st.quality === 'low' || st.batterySaver) && s.visible && !!s.parent!.visible;
      const rect = U.uRect!.value as THREE.Vector4;
      const pp = st.player.position;
      const distToLake = Math.hypot(pp.x - (rect.x + rect.z / 2), pp.z - (rect.y + rect.z / 2));
      if (allowed && (force || wantBake({ distToLake, day: fx.day.value, weather: st.weather ?? 'clear', sinceBake: now - bakedAt, baked: stats.baked }))) {
        if (warm === 'no') warmUp(scene, renderer, s);
        else if (warm === 'yes') {
          force = false;
          bake(scene, renderer, s);
          bakedAt = now;
        }
      }
      const f = scene.fog as THREE.FogExp2 | null;
      U.uFogD!.value = f && f.isFogExp2 ? f.density : 0;
      U.uLight!.value = lightScale(fx.day.value, bakeDay);
      U.uTilt!.value = tilt(windU.str.value, fx.rain.value);
      U.uK!.value = 1;
      const on = allowed && stats.baked;
      mesh!.visible = on;
      stats.on = on;
      stats.light = +(U.uLight!.value as number).toFixed(3);
      stats.tilt = +(U.uTilt!.value as number).toFixed(3);
      stats.draws = on ? 1 : 0;
    },
  };
}
