import * as THREE from 'three';
import {
  AO_CAP,
  AO_FADE_FAR,
  AO_FADE_NEAR,
  AO_MAX,
  AO_REFRESH_MOVE,
  AO_REFRESH_MS,
  AO_SOURCES,
  AO_STRENGTH,
  type AoSpot,
  aoRadius,
  contactAoOff,
  pickNearest,
  SUN_FADE_FROM,
  SUN_FADE_LEN,
  SUN_MAX,
  sunShadowK,
  sunShadowSpot,
} from './contact-ao-model';

/**
 * GFX-CONTACT-AO (LIVEOPS) — soft ground contact shade under trees, rocks and resource nodes in ONE instanced draw.
 * Decals lie on the terrain (aligned to its slope), multiply the frame below them (darkest under the object, no
 * visible rim) and fade out with distance. The nearest set is re-picked about once a second around the camera.
 * No lights, no change to any other material. `?contactao=0` = off; `window.__tfContactAO` = stats.
 */

/** Decals ride at grass height: on a meadow the terrain is hidden by blades, so a decal ON the ground would shade nothing. */
const AO_LIFT = 0.3;

const VERT = /* glsl */ `
attribute float aK;
varying vec2 vUv;
varying float vK;
varying float vDepth;
void main(){
  vUv = uv*2. - 1.;
  vK = aK;
  vec4 mv = modelViewMatrix*instanceMatrix*vec4(position, 1.);
  vDepth = -mv.z;
  gl_Position = projectionMatrix*mv;
}`;

const FRAG = /* glsl */ `
uniform float uNear, uFar, uSunFrom, uSunLen;
varying vec2 vUv;
varying float vK;
varying float vDepth;
void main(){
  float t = length(vUv);
  if (t >= 1.) discard;
  float far = 1. - smoothstep(uNear, uFar, vDepth);
  float shade;
  if (vK >= 0.) { float u = 1. - smoothstep(0., 1., t); shade = vK*u*u*far; }          // contact shade under the object
  else { float u = 1. - smoothstep(.2, 1., t); shade = -vK*u*far*smoothstep(uSunFrom, uSunFrom + uSunLen, vDepth); } // far sun shadow
  shade = min(.8, shade);
  if (shade < .004) discard;
  gl_FragColor = vec4(vec3(1. - shade), 1.);
}`;

type Stats = { off: boolean; spots: number; sun: number; sunK: number; sources: number; refreshes: number; ms: number };

export type ContactAO = {
  stats: Stats;
  update(now: number, scene: THREE.Scene, cam: THREE.Vector3, heightAt: (x: number, z: number) => number, quality?: string, shadowsOn?: boolean): void;
};

export function createContactAO(scene: THREE.Scene): ContactAO {
  const off = typeof location !== 'undefined' && contactAoOff(location.search);
  const stats: Stats = { off, spots: 0, sun: 0, sunK: 0, sources: 0, refreshes: 0, ms: 0 };
  if (typeof window !== 'undefined') (window as unknown as { __tfContactAO: Stats }).__tfContactAO = stats;
  if (off) return { stats, update() {} };

  const cap = AO_CAP;
  const geo = new THREE.PlaneGeometry(1, 1);
  geo.rotateX(-Math.PI / 2);
  geo.deleteAttribute('normal');
  const kAttr = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1);
  kAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aK', kAttr);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uNear: { value: AO_FADE_NEAR }, uFar: { value: AO_FADE_FAR }, uSunFrom: { value: SUN_FADE_FROM }, uSunLen: { value: SUN_FADE_LEN } },
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    depthWrite: false,
    // multiply: result = src × dst
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.DstColorFactor,
    blendDst: THREE.ZeroFactor,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, cap);
  mesh.name = 'contact-ao';
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.renderOrder = -1; // first among the transparents: shade the ground before smoke, water and glass are blended
  mesh.raycast = () => {};
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(mesh);

  let sources: { m: THREE.InstancedMesh; kind: (typeof AO_SOURCES)[number]['kind']; foot: number; tall: number }[] = [];
  let sun: THREE.DirectionalLight | null = null;
  const sunDir = new THREE.Vector3(),
    sunA = new THREE.Vector3(),
    sunB = new THREE.Vector3(),
    yawQ = new THREE.Quaternion();
  let scannedAt = -1e9,
    refreshedAt = -1e9;
  const last = new THREE.Vector3(1e9, 0, 1e9);
  const tmp = new THREE.Matrix4(),
    world = new THREE.Matrix4(),
    pos = new THREE.Vector3(),
    q = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    n = new THREE.Vector3(),
    sc = new THREE.Vector3(),
    out = new THREE.Matrix4();
  let broken = false;

  function scan(): void {
    sources = [];
    sun = null;
    scene.traverse((o) => {
      const l = o as THREE.DirectionalLight;
      if (!sun && l.isDirectionalLight && l.castShadow) sun = l;
      const im = o as THREE.InstancedMesh;
      if (!im.isInstancedMesh) return;
      const src = AO_SOURCES.find((s) => s.match.test(im.name));
      if (!src) return;
      if (!im.geometry.boundingBox) im.geometry.computeBoundingBox();
      const bb = im.geometry.boundingBox!;
      sources.push({ m: im, kind: src.kind, foot: Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z), tall: src.kind === 'tree' ? 4.2 : bb.max.y - bb.min.y });
    });
    stats.sources = sources.length;
  }

  function visibleChain(o: THREE.Object3D): boolean {
    for (let c: THREE.Object3D | null = o; c; c = c.parent) if (!c.visible) return false;
    return true;
  }

  function refresh(cam: THREE.Vector3, heightAt: (x: number, z: number) => number, quality?: string, shadowsOn?: boolean): void {
    const t0 = performance.now();
    const spots: (AoSpot & { h: number })[] = [];
    for (const s of sources) {
      if (!s.m.parent || !visibleChain(s.m)) continue;
      s.m.updateWorldMatrix(true, false);
      world.copy(s.m.matrixWorld);
      for (let i = 0; i < s.m.count; i++) {
        s.m.getMatrixAt(i, tmp);
        tmp.premultiply(world);
        const e = tmp.elements;
        const scale = Math.hypot(e[0]!, e[1]!, e[2]!);
        if (scale < 0.01) continue; // felled / collapsed instance
        spots.push({ x: e[12]!, z: e[14]!, r: aoRadius(s.kind, scale, s.foot), k: AO_STRENGTH[s.kind], d2: 0, h: s.kind === 'tree' || s.kind === 'node-tree' ? s.tall * Math.hypot(e[4]!, e[5]!, e[6]!) * 0.6 : 0 });
      }
    }
    const max = AO_MAX[(quality ?? 'high') as keyof typeof AO_MAX] ?? AO_MAX.high;
    const keep = pickNearest(spots, cam.x, cam.z, Math.min(max, cap), AO_FADE_FAR + 5);
    for (let i = 0; i < keep.length; i++) {
      const s = keep[i]!;
      const y = heightAt(s.x, s.z);
      const ex = 0.8;
      n.set(heightAt(s.x - ex, s.z) - heightAt(s.x + ex, s.z), 2 * ex, heightAt(s.x, s.z - ex) - heightAt(s.x, s.z + ex)).normalize();
      q.setFromUnitVectors(up, n);
      pos.set(s.x, y + AO_LIFT, s.z);
      sc.set(s.r * 2, 1, s.r * 2);
      out.compose(pos, q, sc);
      mesh.setMatrixAt(i, out);
      kAttr.setX(i, s.k);
    }
    // far sun shadows for trees (all trees when there is no shadow map: Low, or the governor switched them off)
    let n2 = keep.length,
      sunK = 0;
    const sl = sun as THREE.DirectionalLight | null;
    if (sl) {
      sl.updateWorldMatrix(true, false);
      sl.target.updateWorldMatrix(true, false);
      sunDir.subVectors(sunA.setFromMatrixPosition(sl.matrixWorld), sunB.setFromMatrixPosition(sl.target.matrixWorld)).normalize();
      sunK = sunShadowK(sunDir.y, sl.intensity);
    }
    mat.uniforms.uSunFrom!.value = shadowsOn === false ? -SUN_FADE_LEN : SUN_FADE_FROM;
    if (sunK > 0.01) {
      let made = 0;
      for (const s of keep as (AoSpot & { h: number })[]) {
        if (made >= SUN_MAX || n2 >= cap) break;
        if (!(s.h > 0)) continue;
        const sh = sunShadowSpot(s.x, s.z, s.r, s.h, sunDir);
        if (!sh) break;
        const y = heightAt(sh.x, sh.z);
        const ex = 0.8;
        n.set(heightAt(sh.x - ex, sh.z) - heightAt(sh.x + ex, sh.z), 2 * ex, heightAt(sh.x, sh.z - ex) - heightAt(sh.x, sh.z + ex)).normalize();
        q.setFromUnitVectors(up, n).multiply(yawQ.setFromAxisAngle(up, sh.yaw));
        pos.set(sh.x, y + AO_LIFT, sh.z);
        sc.set(sh.across * 2, 1, sh.along * 2);
        out.compose(pos, q, sc);
        mesh.setMatrixAt(n2, out);
        kAttr.setX(n2, -sunK);
        n2++;
        made++;
      }
    }
    mesh.count = n2;
    mesh.instanceMatrix.needsUpdate = true;
    kAttr.needsUpdate = true;
    stats.sun = n2 - keep.length;
    stats.sunK = Math.round(sunK * 100) / 100;
    stats.spots = keep.length;
    stats.refreshes++;
    stats.ms = Math.round((performance.now() - t0) * 100) / 100;
  }

  return {
    stats,
    update(now, _scene, cam, heightAt, quality, shadowsOn) {
      if (broken) return;
      try {
        if (now - scannedAt > 5000) {
          scannedAt = now;
          scan();
        }
        const moved = Math.hypot(cam.x - last.x, cam.z - last.z);
        if (now - refreshedAt >= AO_REFRESH_MS || moved > AO_REFRESH_MOVE) {
          refreshedAt = now;
          last.copy(cam);
          refresh(cam, heightAt, quality, shadowsOn);
        }
      } catch (err) {
        broken = true; // never take the game loop down for a cosmetic layer
        mesh.visible = false;
        console.warn('[contact-ao] disabled', err);
      }
    },
  };
}
