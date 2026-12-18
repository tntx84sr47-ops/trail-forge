/**
 * GFX-FIGUREMIRROR (LIVEOPS) — «people and animals reflected in the lake». Rules and numbers: figuremirror-model.ts.
 * A filtered planar reflection. In the lake overlay's onBeforeRender (so it uses the frame's own camera), a mirrored
 * camera (three.js Reflector's math, MIT: the reflected eye and target, the oblique near plane at the water) renders
 * only the render layer FM.layer: the figures near the water, plus every light so the programs stay as for the screen.
 * The target is keyed like the screen (as GFX-SHOREMIRROR), so no material compiles again. The overlay (the lake's
 * geometry and depth texture by reference, terrain.ts untouched) samples it in screen space, shaken by the ripples and
 * the gust patches (GFX-CATSPAWS), by Fresnel. Only while a figure is near the water and the camera near the lake;
 * hidden on Low and with the battery saver. `?figuremirror=0` off; `window.__tfFiguremirror` = {stats}.
 */
import * as THREE from 'three';
import type { GameState } from '@shared/types.ts';
import { fx } from './fx.ts';
import { windU } from './wind.ts';
import { CATSPAWS_GLSL } from './catspaws-model';
import { SM, tilt } from './shoremirror-model';
import { FM, figuremirrorOff, nearWater, reflectance, rtSize } from './figuremirror-model';

const VERT = /* glsl */ `
uniform float uTime, uQ, uRain;
uniform mat4 uTexM;
varying vec3 vW;
varying vec4 vUv;
void main(){
  vec4 wp = modelMatrix*vec4(position, 1.);
  vUv = uTexM*vec4(wp.xyz, 1.);
  if (uQ > 1.5) {
    float w = sin(wp.x*.23 + uTime*.9)*.5 + sin(wp.z*.31 - uTime*.7 + wp.x*.1)*.5;
    wp.y += w*(.035 + uRain*.03); // the lake's own swell (terrain.ts WATER_VERT)
  }
  vW = wp.xyz;
  gl_Position = projectionMatrix*viewMatrix*wp;
}`;

const FRAG = /* glsl */ `
${CATSPAWS_GLSL}
uniform sampler2D uDepth, uFig;
uniform vec4 uRect;
uniform vec2 uDir;
uniform float uTime, uTilt, uTravel, uThr, uShare;
varying vec3 vW;
varying vec4 vUv;
vec3 fmDecode(vec3 c){ return mix(c/12.92, pow((c + .055)/1.055, vec3(2.4)), step(vec3(.04045), c)); }
void main(){
  vec2 duv = (vW.xz - uRect.xy)/uRect.z;
  float depth = texture2D(uDepth, duv).r*12.;
  if (depth < .004) discard;
  vec3 toC = cameraPosition - vW;
  float dist = length(toC);
  vec3 v = toC/dist;
  vec2 rel = vW.xz - (uRect.xy + uRect.z*.5);
  vec2 pp = vec2(dot(rel, uDir) - uTravel, dot(rel, vec2(-uDir.y, uDir.x)));
  float pt = uShare > .001 ? cwPatch(pp, uThr) : 0.;
  float tl = (uTilt + pt*${SM.tiltPatch.toFixed(3)})/(1. + dist/${SM.footM.toFixed(1)});
  vec2 q = vW.xz*vec2(.7, 1.9) + vec2(uTime*.35, -uTime*.6);
  vec2 g = vec2(cwNoise(q) - .5, cwNoise(q.yx*1.3 + 5.1) - .5)*2.*tl;
  vec2 uv = vUv.xy/vUv.w + g*${FM.distort.toFixed(2)};
  vec4 c = texture2D(uFig, uv);
  if (c.a < .02) discard;
  float cv = max(dot(normalize(vec3(-g.x, 1., -g.y)), v), 0.);
  float F = .02 + .98*pow(1. - cv, 5.);
  float a = c.a*min(${FM.maxA.toFixed(2)}, F + ${FM.base.toFixed(2)})*smoothstep(0., .25, depth);
  gl_FragColor = vec4(fmDecode(c.rgb)*${FM.tint.toFixed(2)}, 1.);
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb*a, a);
}`;

type Stats = { off: boolean; on: boolean; lake: boolean; figures: number; near: number; renders: number; rt: string; draws: number };

export type FigureMirror = { stats: Stats; update(st: GameState, scene: THREE.Scene, camera: THREE.Camera): void };

export function createFigureMirror(gust?: { uniforms: Record<string, THREE.IUniform> }): FigureMirror {
  const off = typeof location !== 'undefined' && figuremirrorOff(location.search);
  const stats: Stats = { off, on: false, lake: false, figures: 0, near: 0, renders: 0, rt: '', draws: 0 };
  if (typeof window !== 'undefined') (window as unknown as { __tfFiguremirror: unknown }).__tfFiguremirror = { stats, reflectance };
  if (off) return { stats, update() {} };

  const rt = new THREE.WebGLRenderTarget(16, 16, { depthBuffer: true });
  (rt as unknown as { isXRRenderTarget: boolean }).isXRRenderTarget = true; // programs keyed as for the screen
  rt.texture.colorSpace = THREE.SRGBColorSpace;
  rt.texture.internalFormat = 'RGBA8';
  rt.texture.generateMipmaps = false;
  const mcam = new THREE.PerspectiveCamera();
  mcam.layers.set(FM.layer);

  const gu = gust?.uniforms ?? {};
  const U: Record<string, THREE.IUniform> = {
    uTime: fx.time, uQ: fx.waterQ, uRain: fx.rain,
    uDir: gu.uDir ?? windU.dir, uTravel: gu.uTravel ?? { value: 0 }, uThr: gu.uThr ?? { value: 1 }, uShare: gu.uShare ?? { value: 0 },
    uDepth: { value: null }, uRect: { value: new THREE.Vector4() },
    uFig: { value: rt.texture }, uTexM: { value: new THREE.Matrix4() }, uTilt: { value: SM.tiltBase },
  };
  const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, fog: false });
  mat.blending = THREE.CustomBlending;
  mat.blendSrc = THREE.OneFactor;
  mat.blendDst = THREE.OneMinusSrcAlphaFactor;

  let mesh: THREE.Mesh | null = null;
  let surface: THREE.Mesh | null = null;
  let seekAt = 0;
  let scanAt = 0;
  let roots: THREE.Object3D[] = [];
  const marked = new Set<THREE.Object3D>();
  const tmp = new THREE.Vector3();
  const size = new THREE.Vector2();
  const clear = new THREE.Color();
  // Reflector's scratch
  const nrm = new THREE.Vector3(0, 1, 0), wpos = new THREE.Vector3(), cpos = new THREE.Vector3(), view = new THREE.Vector3();
  const look = new THREE.Vector3(), target = new THREE.Vector3(), rot = new THREE.Matrix4(), plane = new THREE.Plane(), clip = new THREE.Vector4(), q = new THREE.Vector4();

  const setLayer = (root: THREE.Object3D, on: boolean) => root.traverse((o) => { if (on) o.layers.enable(FM.layer); else o.layers.disable(FM.layer); });

  /** Render the figures as seen in the water from `camera`; returns false if the water faces away. */
  const renderMirror = (renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, waterY: number): boolean => {
    wpos.set(camera.position.x, waterY, camera.position.z);
    cpos.setFromMatrixPosition(camera.matrixWorld);
    if (cpos.y <= waterY) return false;
    view.subVectors(wpos, cpos).reflect(nrm).negate().add(wpos);
    rot.extractRotation(camera.matrixWorld);
    look.set(0, 0, -1).applyMatrix4(rot).add(cpos);
    target.subVectors(wpos, look).reflect(nrm).negate().add(wpos);
    mcam.position.copy(view);
    mcam.up.set(0, 1, 0).applyMatrix4(rot).reflect(nrm);
    mcam.lookAt(target);
    mcam.near = camera.near;
    mcam.far = camera.far;
    mcam.updateMatrixWorld();
    mcam.projectionMatrix.copy(camera.projectionMatrix);
    mcam.projectionMatrix.elements[8] *= -1;
    mcam.projectionMatrix.elements[12] *= -1;
    const tm = U.uTexM!.value as THREE.Matrix4;
    tm.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    tm.multiply(mcam.projectionMatrix).multiply(mcam.matrixWorldInverse);
    // the oblique near plane at the water (Lengyel), so nothing under the water shows
    plane.setFromNormalAndCoplanarPoint(nrm, wpos).applyMatrix4(mcam.matrixWorldInverse);
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const pm = mcam.projectionMatrix.elements;
    q.set((Math.sign(clip.x) + pm[8]!) / pm[0]!, (Math.sign(clip.y) + pm[9]!) / pm[5]!, -1, (1 + pm[10]!) / pm[14]!);
    clip.multiplyScalar(2 / clip.dot(q));
    pm[2] = clip.x; pm[6] = clip.y; pm[10] = clip.z + 1 - 0.003; pm[14] = clip.w;
    mcam.projectionMatrixInverse.copy(mcam.projectionMatrix).invert();

    renderer.getDrawingBufferSize(size);
    const [w, h] = rtSize(size.x, size.y);
    if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
    stats.rt = `${w}x${h}`;
    const prevRT = renderer.getRenderTarget();
    const prevXr = renderer.xr.enabled;
    const prevShadow = renderer.shadowMap.autoUpdate;
    const prevAlpha = renderer.getClearAlpha();
    renderer.getClearColor(clear);
    const bg = scene.background;
    renderer.xr.enabled = false;
    renderer.shadowMap.autoUpdate = false;
    scene.background = null;
    renderer.setClearColor(0x000000, 0);
    renderer.setRenderTarget(rt);
    renderer.state.buffers.depth.setMask(true); // the outer render may have left depth writes off (as Reflector)
    renderer.clear();
    renderer.render(scene, mcam);
    renderer.setRenderTarget(prevRT);
    renderer.setClearColor(clear, prevAlpha);
    scene.background = bg;
    renderer.shadowMap.autoUpdate = prevShadow;
    renderer.xr.enabled = prevXr;
    stats.renders++;
    return true;
  };

  const attach = (s: THREE.Mesh) => {
    const su = (s.material as THREE.ShaderMaterial).uniforms;
    for (const k of ['uDepth', 'uRect']) if (su[k]) U[k] = su[k]!; // by reference
    mesh?.removeFromParent();
    mesh = new THREE.Mesh(s.geometry, mat);
    mesh.name = 'figuremirror';
    mesh.position.copy(s.position);
    mesh.position.y += 0.015;
    mesh.frustumCulled = false;
    mesh.renderOrder = s.renderOrder + 0.03; // over the banks' mirror (+0.02), under the gust patches (+0.05)
    mesh.raycast = () => {};
    mesh.visible = false;
    const wy = s.position.y;
    mesh.onBeforeRender = (renderer, scene, camera) => {
      if (!renderMirror(renderer, scene as THREE.Scene, camera as THREE.PerspectiveCamera, wy)) U.uTexM!.value.makeScale(0, 0, 0);
    };
    s.parent!.add(mesh);
    surface = s;
  };

  /** Find the figures (people, animals, boats) and give every light the figures' layer. */
  const scan = (scene: THREE.Scene, rect: THREE.Vector4, wy: number) => {
    const found: THREE.Object3D[] = [];
    scene.traverse((o) => {
      if ((o as THREE.Light).isLight) { o.layers.enable(FM.layer); return; }
      if (o.name.startsWith('char-') || o.name.startsWith('boat-') || o.userData.motionParts) found.push(o);
    });
    roots = found.filter((o) => !found.some((p) => p !== o && isAncestor(p, o)));
    const cx = rect.x + rect.z / 2, cz = rect.y + rect.z / 2;
    let near = 0;
    const now = new Set<THREE.Object3D>();
    for (const r of roots) {
      r.getWorldPosition(tmp);
      if (r.visible && nearWater(tmp.x, tmp.y, tmp.z, cx, cz, rect.z / 2, wy)) { now.add(r); near++; }
    }
    for (const r of marked) if (!now.has(r)) setLayer(r, false);
    for (const r of now) setLayer(r, true); // also catches meshes a rig rebuilt since the last scan
    marked.clear();
    for (const r of now) marked.add(r);
    stats.figures = roots.length;
    stats.near = near;
  };

  return {
    stats,
    update(st, scene, camera) {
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
      const rect = U.uRect!.value as THREE.Vector4;
      const allowed = !(st.quality === 'low' || st.batterySaver) && s.visible && !!s.parent!.visible;
      camera.getWorldPosition(tmp);
      const camNear = Math.hypot(tmp.x - (rect.x + rect.z / 2), tmp.z - (rect.y + rect.z / 2)) <= FM.camNearM;
      if (allowed && camNear && now >= scanAt) { scanAt = now + FM.scanS; scan(scene, rect, s.position.y); }
      U.uTilt!.value = tilt(windU.str.value, fx.rain.value);
      const on = allowed && camNear && stats.near > 0;
      mesh!.visible = on;
      stats.on = on;
      stats.draws = on ? 1 : 0;
    },
  };
}

function isAncestor(a: THREE.Object3D, b: THREE.Object3D): boolean {
  for (let p = b.parent; p; p = p.parent) if (p === a) return true;
  return false;
}
