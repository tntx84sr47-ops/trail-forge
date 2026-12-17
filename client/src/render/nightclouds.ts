/**
 * GFX-NIGHTCLOUDS (LIVEOPS) — «moonlit clouds at night». Rules and numbers: nightclouds-model.ts.
 * One sky shell in front of the stars / Milky Way and behind the hills (depth-tested, no depth write), drawn before the
 * moon (renderOrder 0 vs the moon's 1); the moon is dimmed by the cloud density in its direction instead (C4).
 * `?nightclouds=0` off; `window.__tfNightclouds` = {stats, force({cover, drift})}.
 */
import * as THREE from 'three';
import type { GameState } from '@shared/types.ts';
import { illum, moonAge } from './moon-model';
import { DENSITY_GLSL, NC, type V3, bodyColor, coverFor, weatherLight, density, driftSpeed, moonVisible, nightcloudsOff, showK, threshold, tileNoise } from './nightclouds-model';

const VERT = /* glsl */ `
uniform float uR;
varying vec3 vDir;
void main(){
  vDir = normalize(position);
  gl_Position = projectionMatrix*viewMatrix*vec4(cameraPosition + vDir*uR, 1.);
}`;

const FRAG = /* glsl */ `
${DENSITY_GLSL}
uniform vec3 uBody, uLining, uMoon;
uniform float uShow, uLit;
varying vec3 vDir;
void main(){
  vec3 d = normalize(vDir);
  float c = ncDensity(d);
  float a = c*${NC.alpha}*uShow;
  if (a < .004) discard;
  // C3 the silver lining: thin cloud edges near the moon catch its light
  float near = pow(max(dot(d, uMoon), 0.), 10.);
  float thin = 1. - smoothstep(.2, .85, c); // thin cloud lets the moon through
  vec3 col = uBody*mix(1., .72, smoothstep(.55, 1., c)) + uLining*near*(.18 + .55*thin)*uLit; // thick cores darker
  gl_FragColor = vec4(col, a);
}`;

type Stats = { off: boolean; show: number; cover: number; moonVis: number; draws: number };
type Force = { cover?: number; drift?: [number, number] } | null;

export type Nightclouds = { stats: Stats; update(st: GameState, cam: THREE.Camera, moonIllum?: number): void };

export function createNightclouds(scene: THREE.Scene): Nightclouds {
  const off = typeof location !== 'undefined' && nightcloudsOff(location.search);
  const stats: Stats = { off, show: 0, cover: 0, moonVis: 1, draws: 0 };
  let forced: Force = null;
  if (typeof window !== 'undefined') (window as unknown as { __tfNightclouds: unknown }).__tfNightclouds = { stats, force: (f: Force) => (forced = f) };
  if (off) return { stats, update() {} };

  const n = NC.tex;
  const field = tileNoise();
  const px = new Uint8Array(n * n * 4);
  field.forEach((v, i) => px.set([Math.round(v * 255), 0, 0, 255], i * 4));
  const tex = new THREE.DataTexture(px, n, n, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  const thr = new Map<number, number>(); // cover → threshold, computed once per weather
  const thrFor = (c: number) => {
    let t = thr.get(c);
    if (t === undefined) thr.set(c, (t = threshold(field, n, c)));
    return t;
  };

  const U = {
    uNoise: { value: tex },
    uDrift: { value: new THREE.Vector2(0.13, 0.41) },
    uThr: { value: 1 },
    uR: { value: 1300 },
    uBody: { value: new THREE.Color() },
    uLining: { value: new THREE.Color(NC.lining[0], NC.lining[1], NC.lining[2]) },
    uMoon: { value: new THREE.Vector3(0, 1, 0) },
    uShow: { value: 0 },
    uLit: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.BackSide, fog: false });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), mat);
  mesh.name = 'nightclouds';
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = false;
  mesh.visible = false;
  mesh.renderOrder = 0;
  mesh.raycast = () => {};
  scene.add(mesh);
  mesh.onBeforeRender = (_r, _s, cam) => {
    U.uR.value = Math.min(1540, ((cam as THREE.PerspectiveCamera).far ?? 1600) * 0.96) * 0.9; // inside the stars (0.97)
  };

  let disc: THREE.Object3D | null | undefined;
  let moonMat: THREE.ShaderMaterial | null | undefined;
  let last = typeof performance !== 'undefined' ? performance.now() : 0;
  const md = new THREE.Vector3();
  let broken = false;
  return {
    stats,
    update(st, cam, moonIllum) {
      if (broken) return;
      try {
        const now = performance.now();
        const dt = Math.min(0.25, Math.max(0, (now - last) / 1000));
        last = now;
        const tod = st.timeOfDay ?? 0.5;
        const show = st.quality === 'low' ? 0 : showK(tod);
        stats.show = Math.round(show * 100) / 100;
        mesh.visible = show > 0.01;
        stats.draws = mesh.visible ? 1 : 0;
        if (!mesh.visible) { stats.moonVis = 1; return; }
        // C2 how much sky is covered, C3 the light
        const cover = forced?.cover ?? coverFor(st.weather);
        stats.cover = cover;
        U.uThr.value = thrFor(cover);
        const sp = driftSpeed(st.wind ?? 0.3) * dt; // drifting from the west, a little from the south
        U.uDrift.value.x -= sp * 0.92;
        U.uDrift.value.y += sp * 0.38;
        U.uDrift.value.set(U.uDrift.value.x % 1, U.uDrift.value.y % 1);
        if (forced?.drift) U.uDrift.value.set(forced.drift[0], forced.drift[1]);
        const lit = moonIllum ?? illum(moonAge(st.simTime ?? 0)); // GFX-MOON's own phase (QA can pin it there)
        const night = Math.sin((tod - 0.25) * Math.PI * 2) < 0.003;
        const wk = weatherLight(st.weather);
        const body = bodyColor(night ? lit : 0, tod).map((v) => v * wk);
        U.uBody.value.setRGB(body[0], body[1], body[2]);
        U.uShow.value = show;
        // the moon: sky.ts keeps its disc (hidden at night, the moon drawn there) on the moon's place
        if (disc === undefined) disc = scene.getObjectByName('sky-disc') ?? null;
        if (moonMat === undefined) moonMat = ((scene.getObjectByName('moon') as THREE.Mesh | undefined)?.material as THREE.ShaderMaterial | undefined) ?? null;
        if (disc && night) {
          md.copy(disc.position).sub(cam.position).normalize();
          U.uMoon.value.copy(md);
          U.uLit.value = lit * wk;
          // C4 a cloud over the moon dims its disc (the moon's own uFade is set fresh each frame by moon.update)
          const dens = density(field, n, [md.x, md.y, md.z] as V3, [U.uDrift.value.x, U.uDrift.value.y], U.uThr.value);
          const vis = 1 - (1 - moonVisible(dens)) * show;
          stats.moonVis = Math.round(vis * 100) / 100;
          const fade = moonMat?.uniforms?.uFade as { value: number } | undefined;
          if (fade) fade.value *= vis;
        } else {
          U.uLit.value = 0;
          stats.moonVis = 1;
        }
      } catch (err) {
        broken = true;
        mesh.visible = false;
        console.warn('[nightclouds] disabled', err);
      }
    },
  };
}
