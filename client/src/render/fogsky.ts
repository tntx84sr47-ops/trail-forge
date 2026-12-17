/**
 * GFX-FOGSKY (LIVEOPS) — «a foggy sky in fog». Rules and numbers: fogsky-model.ts. sky.ts is not edited.
 * One veil shell inside the sky dome (inside the stars and GFX-NIGHTCLOUDS' shell, beyond GFX-HORIZON's bands) in the
 * scene's fog colour, so the land fades into it without a line: dense at the horizon, thinner overhead; a bright halo
 * round the sun (forward scattering) and, in thick fog, the sun itself as a pale silver disc you can look at (sky.ts's
 * disc is hidden then: fogged, it is a grey coin darker than its halo); in thin fog it eases that disc toward silver; eases the scene fog colour toward grey, fades sky.ts's cloud sprites and, after moon.update, dims the moon (its uFade, set fresh each frame, as GFX-NIGHTCLOUDS does).
 * 1 draw only while there is fog or dawn mist, 0 lights. `?fogsky=0` off; `window.__tfFogsky` = {stats, force({fog, mist}|null)}.
 */
import * as THREE from 'three';
import type { GameState } from '@shared/types.ts';
import { FOGSKY_GLSL, FS2, ease, fogTargets, fogskyOff } from './fogsky-model';

const VERT = /* glsl */ `
uniform float uR;
varying vec3 vDir;
void main(){
  vDir = position;
  vec4 w = vec4(cameraPosition + position*uR, 1.);
  gl_Position = projectionMatrix*viewMatrix*w;
}`;

const FRAG = /* glsl */ `
${FOGSKY_GLSL}
uniform float uFog, uMist, uDisc;
uniform vec3 uCol, uSun, uSunCol;
varying vec3 vDir;
void main(){
  vec3 d = normalize(vDir);
  float deg = degrees(asin(clamp(d.y, -1., 1.)));
  float a = fsVeil(deg, uFog, uMist);
  float sd = degrees(acos(clamp(dot(d, uSun), -1., 1.)));
  float h = fsHalo(sd, uFog)*smoothstep(-6., 2., degrees(asin(uSun.y)));
  // the sun's own disc, seen through the fog as a pale silver coin (sky.ts's disc is hidden in thick fog)
  float core = (1. - smoothstep(${(FS2.discDeg * 0.85).toFixed(2)}, ${FS2.discDeg.toFixed(2)}, sd))*uDisc;
  vec3 col = uCol + uSunCol*h + vec3(1., .99, .96)*core*1.15;
  float al = clamp(a + h*.5 + core, 0., 1.);
  if (al < .004) discard;
  gl_FragColor = vec4(col, al);
  #include <colorspace_fragment>
}`; // the fog colour is linear, as every lit material's: convert it as they do, or the sky comes out darker than the land

type Stats = { off: boolean; on: boolean; fog: number; mist: number; draws: number; disc: boolean };

export type FogSky = {
  stats: Stats;
  /** after sky.update and moon.update */
  update(st: GameState, cam: THREE.Camera, scene: THREE.Scene): void;
};

export function createFogSky(scene: THREE.Scene): FogSky {
  const off = typeof location !== 'undefined' && fogskyOff(location.search);
  const stats: Stats = { off, on: false, fog: 0, mist: 0, draws: 0, disc: false };
  let forced: { fog: number; mist: number } | null = null;
  if (typeof window !== 'undefined') (window as unknown as { __tfFogsky: unknown }).__tfFogsky = { stats, force: (f: { fog: number; mist: number } | null) => { forced = f; } };
  if (off) return { stats, update() {} };

  const U = {
    uR: { value: 1250 },
    uFog: { value: 0 },
    uMist: { value: 0 },
    uDisc: { value: 0 },
    uCol: { value: new THREE.Color(0.8, 0.82, 0.84) },
    uSun: { value: new THREE.Vector3(0, 1, 0) },
    uSunCol: { value: new THREE.Color(1, 0.95, 0.88) },
  };
  const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.BackSide, fog: false });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), mat);
  mesh.name = 'fogsky';
  mesh.frustumCulled = false;
  mesh.renderOrder = 1.5; // after GFX-HORIZON's bands (1): the fog hides the far hills; before far lights / smoke (2)
  mesh.visible = false;
  mesh.raycast = () => {};
  scene.add(mesh);
  mesh.onBeforeRender = (_r, _s, cam) => {
    U.uR.value = Math.min(1100, ((cam as THREE.PerspectiveCamera).far ?? 1600) * 0.7); // inside GFX-HORIZON's nearest band (1150 m)
  };

  let fog = 0, mist = 0;
  let last = performance.now();
  let disc: THREE.Mesh | null | undefined;
  let moonMat: THREE.ShaderMaterial | null | undefined;
  const pale = new THREE.Color(), WHITE = new THREE.Color(1, 1, 1), grey = new THREE.Color();
  let sky: THREE.Object3D | null | undefined;
  let nightClouds: THREE.Object3D | null | undefined;

  return {
    stats,
    update(st, _cam, sc) {
      const now = performance.now();
      const dt = Math.min(0.5, (now - last) / 1000);
      last = now;
      const t = forced ?? fogTargets(st.weather ?? 'clear', st.timeOfDay, st.wind ?? 0);
      fog = forced ? t.fog : ease(fog, t.fog, dt);
      mist = forced ? t.mist : ease(mist, t.mist, dt);
      stats.fog = +fog.toFixed(3);
      stats.mist = +mist.toFixed(3);
      const on = fog > 0.01 || mist > 0.01;
      mesh.visible = on;
      stats.on = on;
      stats.draws = on ? 1 : 0;
      if (!on) return;
      const fc = (sc.fog as THREE.FogExp2 | null)?.color;
      if (fc) {
        // fog is grey-white, not the painted dawn's peach: ease the scene fog (land and sky alike, so they still meet) toward its own grey
        const l = fc.r * 0.3 + fc.g * 0.59 + fc.b * 0.11;
        grey.setRGB(l * 0.97, l, l * 1.04);
        fc.lerp(grey, FS2.neutral * fog);
        U.uCol.value.copy(fc);
      }
      // sky.ts's cloud and sun-shaft sprites are lost in the fog (their opacity is set fresh each frame)
      if (sky === undefined) sky = sc.getObjectByName('sky') ?? null;
      if (sky && fog > 0.01) for (const o of sky.children) {
        const m = (o as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined;
        if ((o as THREE.Mesh).geometry?.type === 'PlaneGeometry' && m?.transparent) m.opacity *= 1 - FS2.spriteFade * fog;
      }
      U.uFog.value = fog;
      U.uMist.value = mist;
      const a = (st.timeOfDay - 0.25) * Math.PI * 2; // the sun as sky.ts places it
      U.uSun.value.set(Math.cos(a) * 180, Math.sin(a) * 180, Math.sin(a * 0.35) * 40).normalize();
      // the halo takes the fog's own colour, brightened: a pale glow, not a yellow one
      U.uSunCol.value.copy(U.uCol.value).lerp(WHITE, 0.6);
      // the sun disc through fog: pale silver; the moon fades (both are set fresh by sky / moon each frame)
      if (disc === undefined) disc = (sc.getObjectByName('sky-disc') as THREE.Mesh | undefined) ?? null;
      stats.disc = !!disc;
      const dm = disc?.material as THREE.MeshBasicMaterial | undefined;
      // by day sky.ts's disc is itself fogged to a grey coin darker than its halo: in thick fog the veil draws the sun
      // instead (moon.update sets the disc's visibility fresh each frame, before this)
      const thick = disc?.visible === true && fog > FS2.discFog;
      if (disc && thick) disc.visible = false;
      U.uDisc.value = thick ? 1 : 0;
      if (dm?.color && fog > 0.01 && !thick) {
        pale.copy(U.uCol.value).lerp(WHITE, 0.8);
        dm.color.lerp(pale, FS2.discPale * fog);
      }
      // GFX-NIGHTCLOUDS' shell lies beyond the veil and showed through it faintly at night: in fog there is no cloud deck to see
      if (nightClouds === undefined) nightClouds = sc.getObjectByName('nightclouds') ?? null;
      if (nightClouds && fog > FS2.discFog) nightClouds.visible = false;
      if (moonMat === undefined) moonMat = ((sc.getObjectByName('moon') as THREE.Mesh | undefined)?.material as THREE.ShaderMaterial | undefined) ?? null;
      const fade = moonMat?.uniforms?.uFade as { value: number } | undefined;
      if (fade) fade.value *= 1 - FS2.nightDim * fog;
    },
  };
}
