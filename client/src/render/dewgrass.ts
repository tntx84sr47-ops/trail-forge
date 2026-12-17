/**
 * GFX-DEWGRASS (LIVEOPS) — «dew on the meadow at dawn, and the dew trail». Rules and numbers: dewgrass-model.ts.
 * One draw: a dew layer floating at the grass tops over a 40 m patch round the camera (a 1 m grid following the ground,
 * snapped to whole steps). Its fragment shader scatters countless dew drops in world-space cells (finer near the camera,
 * coarser by powers of two as a pixel covers more ground, so it never shimmers into noise): a silver sheen toward a low
 * sun (forward scatter, as GFX-DEWWEBS) and pin-point flashes as the view crosses a drop's glint angle. The walkers
 * (every `char-*` in the scene: the hero, Adam, Jacqueline, remote players) leave a trail rasterised into a small byte
 * texture; there the dew is knocked off and the grass shows darker. Premultiplied (adds light, darkens the trail), depth-tested (grass blades in front hide it), no depth write, 0 lights;
 * the v2 world only, none on Low or with the battery saver. `?dewgrass=0` off; `window.__tfDewgrass` = {stats, force(k|null)}.
 */
import * as THREE from 'three';
import type { GameState } from '@shared/types.ts';
import { cragEnv } from './crags-env.ts';
import { type Weather, type WebGround, dewK, wetStep } from './dewwebs-model';
import { DG, type Trail, dewgrassOff, meadowK, newTrail, patchOrigin, stepTrail, trailRaster } from './dewgrass-model';

const N = Math.round((DG.half * 2) / DG.grid) + 1; // vertices per side

const VERT = /* glsl */ `
attribute float aMeadow;
varying vec3 vW;
varying float vMeadow;
void main(){
  vec4 w = modelMatrix*vec4(position, 1.);
  vW = w.xyz; vMeadow = aMeadow;
  gl_Position = projectionMatrix*viewMatrix*w;
}`;

const FRAG = /* glsl */ `
uniform float uK, uT;
uniform vec3 uSun, uSunCol, uSky;
uniform vec4 uBox; // trail texture: x0, z0, size
uniform sampler2D uTrail;
varying vec3 vW;
varying float vMeadow;
float dgH(vec2 c){ return fract(sin(dot(c, vec2(127.1, 311.7)))*43758.5453); }
void main(){
  vec3 to = vW - cameraPosition;
  float d = length(to);
  float fade = (1. - smoothstep(${DG.fadeLo.toFixed(1)}, ${DG.fadeHi.toFixed(1)}, d))*smoothstep(.6, 1.6, d)*vMeadow;
  vec2 tuv = (vW.xz - uBox.xy)/uBox.z;
  float kn = texture2D(uTrail, tuv).r;
  float dew = fade*(1. - kn)*uK;
  float dark = fade*kn*uK*.22; // the trail: the blades shed their dew film and show their own deep, wet green
  if (dew < .003 && dark < .003) discard;
  vec3 view = to/d;
  float up = smoothstep(-.03, .06, uSun.y);
  float fw = smoothstep(-.2, .97, dot(view, uSun));
  float g = .22 + up*(.18 + 1.6*fw*fw);
  // the drops: one per glint cell (a share of them), the cell as fine as the pixel allows
  vec2 p = vW.xz;
  float fp = max(length(fwidth(p)), 1e-4); // metres per pixel on this ground
  float lv = max(0., ceil(log2(fp*1.8/${DG.glintCell.toFixed(3)})));
  float cell = ${DG.glintCell.toFixed(3)}*exp2(lv);
  vec2 c = floor(p/cell);
  float h1 = dgH(c + lv*7.), h2 = dgH(c + 17.3), h3 = dgH(c + 31.7);
  vec2 ctr = (c + .2 + .6*vec2(h2, h3))*cell;
  vec2 jx = dFdx(p), jy = dFdy(p); // ground metres per screen pixel: the drop stays a round dot on screen
  float det = jx.x*jy.y - jy.x*jx.y;
  vec2 dl = ctr - p;
  vec2 dpx2 = abs(det) > 1e-12 ? vec2(jy.y*dl.x - jy.x*dl.y, -jx.y*dl.x + jx.x*dl.y)/det : vec2(9.);
  float dpx = length(dpx2);
  float ph = h1*97. + dot(cameraPosition, vec3(3.1, 2.3, 3.7))*(.6 + h2) + uT*(.3 + h3*.6);
  float fl = pow(.5 + .5*sin(ph), 40.)*step(h1, ${DG.glintShare.toFixed(2)});
  float spark = fl*exp(-dpx*dpx*1.6)*up*(.15 + fw*fw);
  vec3 col = (mix(uSunCol, vec3(.85, .9, 1.), .45)*g*.09 + uSky*.08)*dew + uSunCol*spark*dew*3.;
  gl_FragColor = vec4(col, dark); // premultiplied: adds the dew's light, and darkens the trail by dark
}`;

type Stats = { off: boolean; on: boolean; trail: number; k: number; draws: number; v2: boolean; buildMs: number };

export type DewGrass = { stats: Stats; update(st: GameState, cam: THREE.Camera, scene: THREE.Scene, now: number): void };

export function createDewGrass(scene: THREE.Scene): DewGrass {
  const off = typeof location !== 'undefined' && dewgrassOff(location.search);
  const stats: Stats = { off, on: false, trail: 0, k: 0, draws: 0, v2: false, buildMs: 0 };
  let forced: number | null = null;
  if (typeof window !== 'undefined') (window as unknown as { __tfDewgrass: unknown }).__tfDewgrass = { stats, force: (k: number | null) => { forced = k; } };
  if (off) return { stats, update() {} };

  const tex = new THREE.DataTexture(new Uint8Array(DG.res * DG.res), DG.res, DG.res, THREE.RedFormat, THREE.UnsignedByteType);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  const U = {
    uT: { value: 0 },
    uK: { value: 0 },
    uSun: { value: new THREE.Vector3(1, 0.1, 0) },
    uSunCol: { value: new THREE.Color(1, 0.8, 0.55) },
    uSky: { value: new THREE.Color(0.5, 0.58, 0.7) },
    uBox: { value: new THREE.Vector4(0, 0, DG.half * 2, 0) },
    uTrail: { value: tex },
  };
  const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: THREE.NormalBlending, premultipliedAlpha: true, fog: false }); // one pass: light added, the trail darkened
  const geo = new THREE.BufferGeometry();
  const pos = new THREE.BufferAttribute(new Float32Array(N * N * 3), 3);
  const mead = new THREE.BufferAttribute(new Float32Array(N * N), 1);
  geo.setAttribute('position', pos);
  geo.setAttribute('aMeadow', mead);
  const idx: number[] = [];
  for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) { const a = j * N + i; idx.push(a, a + N, a + 1, a + 1, a + N, a + N + 1); }
  geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'dewgrass';
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  mesh.visible = false;
  scene.add(mesh);

  let key = '';
  let ground: WebGround | null = null;
  let origin: [number, number] = [1e9, 1e9];
  let wet = 0;
  let prevNow = 0;
  let trail: Trail = newTrail();
  let trailDirty = true;
  const t0 = performance.now();
  const SKY = new THREE.Color(0.5, 0.58, 0.7);
  const warm = new THREE.Color(1, 0.7, 0.42), white = new THREE.Color(1, 0.97, 0.9);

  const build = (o: [number, number]) => {
    if (!ground) return;
    const a = pos.array as Float32Array, m = mead.array as Float32Array;
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const x = o[0] + i * DG.grid, z = o[1] + j * DG.grid, v = j * N + i;
        a[v * 3] = x; a[v * 3 + 1] = ground.height(x, z) + DG.lift; a[v * 3 + 2] = z;
        const e = Math.max(Math.abs(i / (N - 1) - 0.5), Math.abs(j / (N - 1) - 0.5)) * 2; // fade the square's rim
        m[v] = meadowK(ground, x, z) * (1 - Math.max(0, e - 0.85) / 0.15);
      }
    }
    pos.needsUpdate = true;
    mead.needsUpdate = true;
    origin = o;
    U.uBox.value.set(o[0], o[1], DG.half * 2, 0);
    trailDirty = true;
  };

  return {
    stats,
    update(st, cam, sc, now) {
      const dt = prevNow ? Math.min(0.5, (now - prevNow) / 1000) : 0;
      prevNow = now;
      const weather = (st.weather ?? 'clear') as Weather;
      wet = wetStep(wet, weather, dt);
      const k = forced ?? dewK(st.timeOfDay, weather, wet);
      stats.k = k;
      const kk = `${st.seed}|${st.mapId}|${st.worldV ?? 1}|${(st.builds ?? []).length}`;
      if (kk !== key) {
        key = kk;
        ground = cragEnv(st);
        trail = newTrail();
        origin = [1e9, 1e9];
      }
      stats.v2 = !!ground;
      // the trail lasts while the dew is down: a dry midday wipes it, the next dawn starts clean
      if (k < 0.2 && forced === null && trail.pts.length) { trail = newTrail(); trailDirty = true; }
      const walkers: { id: string; x: number; z: number }[] = [];
      for (const o of sc.children) if (o.name.startsWith('char-') && o.visible) walkers.push({ id: o.name, x: o.position.x, z: o.position.z });
      if (stepTrail(trail, walkers)) trailDirty = true;
      stats.trail = trail.pts.length;
      const on = !!ground && k > 0.01 && st.quality !== 'low' && !st.batterySaver;
      mesh.visible = on;
      stats.on = on;
      stats.draws = on ? 1 : 0;
      if (!on) return;
      const o = patchOrigin(cam.position.x, cam.position.z);
      if (o[0] !== origin[0] || o[1] !== origin[1]) { const b0 = performance.now(); build(o); stats.buildMs = +(performance.now() - b0).toFixed(2); }
      if (trailDirty) {
        (tex.image.data as Uint8Array).set(trailRaster(trail.pts, origin[0], origin[1], DG.half * 2));
        tex.needsUpdate = true;
        trailDirty = false;
      }
      const a = (st.timeOfDay - 0.25) * Math.PI * 2; // the sun as sky.ts places it (not clamped above the horizon)
      U.uSun.value.set(Math.cos(a) * 180, Math.sin(a) * 180, Math.sin(a * 0.35) * 40).normalize();
      U.uSunCol.value.copy(warm).lerp(white, Math.min(1, Math.max(0, (U.uSun.value.y - 0.05) / 0.35)));
      U.uSunCol.value.multiplyScalar(weather === 'clear' ? 1 : weather === 'fog' ? 0.55 : 0.3);
      U.uSky.value.copy(SKY).multiplyScalar(weather === 'fog' ? 1.7 : weather === 'clear' ? 1 : 1.25);
      U.uK.value = k;
      U.uT.value = (performance.now() - t0) / 1000;
    },
  };
}
