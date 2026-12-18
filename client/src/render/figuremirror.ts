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
import { lakeOverlay } from './lake-overlay';
import { FM, figuremirrorOff, nearWater, reflectance, rtSize } from './figuremirror-model';

/** The figures layer of the lake overlay (GFX-LAKECOMP): what this module's own draw used to write. */
const LAYER = /* glsl */ `
uniform sampler2D uFmFig;
vec4 fmLayer(LakeCtx c){
  vec2 uv = c.uv.xy/c.uv.w + c.g*${FM.distort.toFixed(2)};
  vec4 f = texture2D(uFmFig, uv);
  if (f.a < .02) return vec4(0.);
  float cv = max(dot(normalize(vec3(-c.g.x, 1., -c.g.y)), c.v), 0.);
  float F = .02 + .98*pow(1. - cv, 5.);
  float a = f.a*min(${FM.maxA.toFixed(2)}, F + ${FM.base.toFixed(2)})*smoothstep(0., .25, c.depth);
  return vec4(linearToOutputTexel(vec4(bakeDecode(f.rgb)*${FM.tint.toFixed(2)}, 1.)).rgb*a, a);
}`;
type Stats = { off: boolean; on: boolean; lake: boolean; figures: number; near: number; renders: number; rt: string; draws: number };

export type FigureMirror = { stats: Stats; update(st: GameState, scene: THREE.Scene, camera: THREE.Camera): void };

/** `_gust` is kept for the hook line's signature: the gust field now lives in the shared lake overlay. */
export function createFigureMirror(_gust?: unknown): FigureMirror {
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

  const ov = lakeOverlay();
  const U = ov.shared;
  const L: Record<string, THREE.IUniform> = { uFmFig: { value: rt.texture } };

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
    const tm = U.uFmTexM!.value as THREE.Matrix4;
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

  ov.register({
    key: 'figure', uniforms: L, glsl: LAYER, fn: 'fmLayer',
    beforeRender: (renderer, scene, camera, surf) => {
      if (!renderMirror(renderer, scene, camera as THREE.PerspectiveCamera, surf.position.y)) (U.uFmTexM!.value as THREE.Matrix4).makeScale(0, 0, 0);
    },
  });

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
      const s = ov.sync(scene);
      if (!s) { stats.lake = false; ov.setOn('figure', false); return; }
      stats.lake = true;
      const rect = U.uRect!.value as THREE.Vector4;
      const allowed = !(st.quality === 'low' || st.batterySaver) && s.visible && !!s.parent!.visible;
      camera.getWorldPosition(tmp);
      const camNear = Math.hypot(tmp.x - (rect.x + rect.z / 2), tmp.z - (rect.y + rect.z / 2)) <= FM.camNearM;
      if (allowed && camNear && now >= scanAt) { scanAt = now + FM.scanS; scan(scene, rect, s.position.y); }
      const on = allowed && camNear && stats.near > 0;
      ov.setOn('figure', on);
      stats.on = on;
      stats.draws = 0; // drawn by the one lake overlay (GFX-LAKECOMP)
    },
  };
}

function isAncestor(a: THREE.Object3D, b: THREE.Object3D): boolean {
  for (let p = b.parent; p; p = p.parent) if (p === a) return true;
  return false;
}
