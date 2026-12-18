/**
 * GFX-CANOPYDRIP (LIVEOPS) — «the trees drip». Rules and numbers: canopydrip-model.ts.
 * Every 2 s the tree crowns near the camera are found among the instanced parts of the 'trees' group (read-only:
 * terrain.ts / glb-forest.ts untouched) — each instance's own world box; a crown gets CD.perTree drip points once
 * (cached per mesh + instance), dropping from its lower part to the ground (heightAt). The drops are the GFX-EAVEDRIPS
 * streak + splash (shared mesh code, 1 instanced draw), each point at its own irregular pace (uJit).
 * Off on Low / battery saver, when dry, and with `?canopydrip=0`; `window.__tfCanopydrip` = {stats, rate(v)}.
 */
import * as THREE from 'three';
import type { GameState } from '@shared/types.ts';
import { createHeightContext } from '@shared/terrain.ts';
import { fx } from './fx.ts';
import { windU } from './wind.ts';
import { lakeOverlay } from './lake-overlay';
import { makeDripMesh, type Drip } from './eavedrips';
import { CD, canopyPeriod, canopyRate, canopydripOff, crownBottomK, crownDrips, isCrown } from './canopydrip-model';

const bottoms = new WeakMap<THREE.BufferGeometry, number>();
/** 0..1 up the part's box where its crown starts (once per geometry). */
function crownBottomOf(g: THREE.BufferGeometry): number {
  let k = bottoms.get(g);
  if (k === undefined) {
    const pos = g.getAttribute('position');
    const xs: number[] = [], ys: number[] = [], zs: number[] = [];
    if (pos) for (let i = 0; i < pos.count; i++) { xs.push(pos.getX(i)); ys.push(pos.getY(i)); zs.push(pos.getZ(i)); }
    k = crownBottomK(xs, ys, zs);
    bottoms.set(g, k);
  }
  return k;
}

type Stats = { off: boolean; on: boolean; crowns: number; drops: number; rate: number; period: number; scanMs: number; draws: number };
export type CanopyDrip = { stats: Stats; update(st: GameState, scene: THREE.Scene, camera: THREE.Camera): void };

export function createCanopyDrip(): CanopyDrip {
  const off = typeof location !== 'undefined' && canopydripOff(location.search);
  const stats: Stats = { off, on: false, crowns: 0, drops: 0, rate: 0, period: 0, scanMs: 0, draws: 0 };
  let forced: number | null = null;
  if (typeof window !== 'undefined') (window as unknown as { __tfCanopydrip: unknown }).__tfCanopydrip = { stats, rate: (v: number | null) => { forced = v; } };
  if (off) return { stats, update() {} };

  const { mesh, U, set } = makeDripMesh('canopydrip', CD.maxDrops);
  U.uJit!.value = CD.jitter;
  const sh = lakeOverlay().shared;
  const cache = new Map<string, Drip[]>();
  let scanAt = 0;
  let hctx: { key: string; heightAt: (x: number, z: number) => number } | null = null;
  const cam = new THREE.Vector3();
  const m4 = new THREE.Matrix4(), box = new THREE.Box3();

  const scan = (st: GameState, scene: THREE.Scene) => {
    const t0 = performance.now();
    const key = `${st.seed}|${st.mapId}|${st.worldV}`;
    if (!hctx || hctx.key !== key) { hctx = { key, heightAt: createHeightContext(st.seed, st.mapId, st.worldV === 2 ? 2 : 1).heightAt }; cache.clear(); }
    const groups: THREE.Object3D[] = []; // terrain.ts and glb-forest.ts both name their group 'trees'
    scene.traverse((o) => { if (o.name === 'trees') groups.push(o); });
    const live = new Set<string>();
    const pts: Drip[] = [];
    let crowns = 0;
    for (const trees of groups) trees.traverse((o) => {
      const im = o as THREE.InstancedMesh;
      if (!im.isInstancedMesh || !im.visible || !im.geometry) return;
      if (!im.geometry.boundingBox) im.geometry.computeBoundingBox();
      const gb = im.geometry.boundingBox!;
      im.updateMatrixWorld();
      for (let i = 0; i < im.count; i++) {
        im.getMatrixAt(i, m4);
        m4.premultiply(im.matrixWorld);
        const tx = m4.elements[12]!, tz = m4.elements[14]!;
        if (Math.hypot(tx - cam.x, tz - cam.z) > CD.nearM) continue;
        box.copy(gb).applyMatrix4(m4);
        const w = Math.min(box.max.x - box.min.x, box.max.z - box.min.z), h = box.max.y - box.min.y;
        if (!isCrown(w, h)) continue;
        const k = `${im.uuid}|${i}|${tx.toFixed(1)}|${tz.toFixed(1)}`;
        live.add(k);
        let d = cache.get(k);
        if (!d) {
          d = [];
          // The crown's underside: where the part's vertices spread out from the trunk (whole-tree models stand on the
          // ground, so their box bottom is the trunk foot, not the leaves).
          const lo = box.min.y + h * crownBottomOf(im.geometry);
          for (const p of crownDrips(box.min.x, box.max.x, lo, box.max.y, box.min.z, box.max.z, Math.abs(tx * 3.7 + tz * 1.3))) {
            const g = hctx!.heightAt(p.x, p.z);
            if (p.y - g < CD.minClear) continue;
            d.push({ x: p.x, y: p.y, z: p.z, h: p.y - g, seed: p.seed });
          }
          cache.set(k, d);
        }
        if (d.length) { crowns++; for (const p of d) pts.push(p); }
      }
    });
    for (const k of cache.keys()) if (!live.has(k)) cache.delete(k);
    // nearest crowns first when over the cap
    if (pts.length > CD.maxDrops) pts.sort((a, b) => Math.hypot(a.x - cam.x, a.z - cam.z) - Math.hypot(b.x - cam.x, b.z - cam.z));
    stats.drops = set(pts);
    stats.crowns = crowns;
    stats.scanMs = +(performance.now() - t0).toFixed(1);
  };

  return {
    stats,
    update(st, scene, camera) {
      if (!mesh.parent) scene.add(mesh);
      const allowed = !(st.quality === 'low' || st.batterySaver);
      const rate = allowed ? (forced ?? canopyRate(fx.rain.value, fx.wet.value)) : 0;
      const period = canopyPeriod(rate);
      stats.rate = +rate.toFixed(3);
      stats.period = Number.isFinite(period) ? +period.toFixed(2) : -1;
      if (!Number.isFinite(period)) { mesh.visible = false; stats.on = false; stats.draws = 0; return; }
      camera.getWorldPosition(cam);
      const now = performance.now() / 1000;
      if (now >= scanAt) { scanAt = now + 2; scan(st, scene); }
      U.uPeriod!.value = period;
      U.uWind!.value = st.weather === 'storm' ? windU.str.value : 0.3 * windU.str.value;
      U.bottomColor = sh.bottomColor!;
      mesh.visible = stats.drops > 0;
      stats.on = mesh.visible;
      stats.draws = mesh.visible ? 1 : 0;
    },
  };
}
