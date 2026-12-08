/**
 * LEAD S-6376c66 (owner idea 2026-12-07): lanterns throw real light — on High and Ultra only.
 *
 * Until now every lantern (village lamp posts, the trail lantern in the hero's off-hand, the starter shelter lamp, dungeon
 * lanterns) only glowed by itself (emissive material) and lit nothing around it. This adds a small fixed pool of warm
 * PointLights — High 2, Ultra 4, none below — that sit on the lit lanterns nearest the camera at night. The pool size never
 * changes while a tier is on, so three.js never recompiles shaders when lanterns come and go: a light that has no lantern
 * fades to 0 instead of being removed. No shadows (shadow cubes are 6 extra passes each).
 *
 * Which lanterns: any visible mesh whose material glows in the lantern's warm amber (linear emissive r high, g/r 0.3–0.7,
 * blue low, intensity ≥ 0.3). Fire (deep orange, g/r < 0.2) is excluded, and so is anything within 2.5 m of a scene light
 * that is not ours (the camp fire already has its own). Instanced lamp posts count once per instance. No other module needs
 * to change: a new lantern model that glows amber is picked up by itself.
 */
import * as THREE from 'three';
import { POOL_BY_QUALITY, isLanternGlow, isNight, pickNearest } from './lantern-lights-pure.ts';

type Quality = 'low' | 'medium' | 'high' | 'ultra' | string;
interface Src { mesh: THREE.Mesh; inst: number }

const RANGE = 10; // metres a lantern's light reaches
const NIGHT_INTENSITY = 2.6;
const COLOR = 0xffa84a;

let installed = false;

export function installLanternLights(scene: THREE.Scene, camera: THREE.Camera, getState: () => { quality?: Quality; timeOfDay: number; batterySaver?: boolean }): void {
  if (installed) return;
  installed = true;
  const pool: THREE.PointLight[] = [];
  const targets: (Src | null)[] = [];
  const tgtPos = new THREE.Vector3();
  let srcs: Src[] = [];
  let lastScan = -1e9;
  let lastPick = -1e9;
  const tmpM = new THREE.Matrix4();
  const camPos = new THREE.Vector3();
  const box = new THREE.Box3();

  const resize = (n: number): void => {
    while (pool.length > n) { const l = pool.pop()!; scene.remove(l); l.dispose(); targets.pop(); }
    while (pool.length < n) {
      const l = new THREE.PointLight(COLOR, 0, RANGE, 2);
      l.castShadow = false;
      l.name = 'lead-lantern-light';
      l.userData.leadLantern = true;
      scene.add(l);
      pool.push(l);
      targets.push(null);
    }
  };

  const scan = (): void => {
    srcs = [];
    scene.traverseVisible((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || !(m.layers.mask & 1)) return;
      const mat = (Array.isArray(m.material) ? m.material[0] : m.material) as THREE.MeshStandardMaterial | undefined;
      const e = mat?.emissive;
      if (!e || !isLanternGlow(e.r, e.g, e.b, mat!.emissiveIntensity ?? 1)) return;
      const im = m as unknown as THREE.InstancedMesh;
      if (im.isInstancedMesh) for (let i = 0; i < im.count; i++) srcs.push({ mesh: m, inst: i });
      else srcs.push({ mesh: m, inst: -1 });
    });
  };

  const posOf = (s: Src, out: THREE.Vector3): THREE.Vector3 => {
    const m = s.mesh;
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    box.copy(m.geometry.boundingBox!);
    box.getCenter(out);
    if (s.inst >= 0) { (m as unknown as THREE.InstancedMesh).getMatrixAt(s.inst, tmpM); out.applyMatrix4(tmpM); }
    return out.applyMatrix4(m.matrixWorld);
  };

  const otherLights = (): THREE.Vector3[] => {
    const out: THREE.Vector3[] = [];
    scene.traverseVisible((o) => { const l = o as THREE.PointLight; if (l.isPointLight && !l.userData.leadLantern) out.push(l.getWorldPosition(new THREE.Vector3())); });
    return out;
  };

  const frame = (): void => {
    requestAnimationFrame(frame);
    const st = getState();
    const want = st.batterySaver ? 0 : POOL_BY_QUALITY[String(st.quality)] ?? 0;
    if (want !== pool.length) resize(want); // a tier change recompiles once anyway
    if (!pool.length) return;
    const now = performance.now();
    const night = isNight(st.timeOfDay);
    if (night && now - lastScan > 3000) { lastScan = now; scan(); }
    if (night && now - lastPick > 250) {
      lastPick = now;
      camera.getWorldPosition(camPos);
      const fires = otherLights();
      const live = srcs.filter((s) => s.mesh.visible && s.mesh.parent).map((s) => ({ s, p: posOf(s, new THREE.Vector3()) }));
      const free = live.filter((x) => !fires.some((f) => f.distanceTo(x.p) < 2.5));
      const pick = pickNearest(free.map((x) => x.p), camPos, pool.length);
      const chosen = pick.map((k) => free[k]!.s);
      // keep a light on the lantern it already lights (no swapping between two lamps), give the rest out in order
      const next: (Src | null)[] = targets.map((t) => (t && chosen.includes(t) ? t : null));
      for (const c of chosen) if (!next.includes(c)) { const j = next.indexOf(null); if (j >= 0) next[j] = c; }
      for (let i = 0; i < pool.length; i++) targets[i] = next[i] ?? null;
    }
    // held lanterns move every frame: follow the target when it is the same lantern, fade in / out otherwise
    for (let i = 0; i < pool.length; i++) {
      const l = pool[i]!;
      const src = night ? targets[i] : null;
      const t = src ? posOf(src, tgtPos) : null;
      const goal = t ? NIGHT_INTENSITY * (0.94 + 0.06 * Math.sin(now * 0.011 + i * 1.7)) : 0;
      if (t) l.position.copy(t);
      l.intensity += (goal - l.intensity) * 0.12;
      if (l.intensity < 0.01 && !t) l.intensity = 0;
    }
  };
  requestAnimationFrame(frame);
  (window as unknown as { __tfLanternLights?: () => { n: number; lit: number; srcs: number } }).__tfLanternLights = () => ({
    n: pool.length,
    lit: pool.filter((l) => l.intensity > 0.5).length,
    srcs: srcs.length,
  });
}
