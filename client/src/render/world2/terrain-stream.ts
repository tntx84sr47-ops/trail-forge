import * as THREE from 'three';
import type { Game } from '@shared/index.ts';
import type { World2Model } from '@shared/world/index.ts';
import type { TerrainDelta } from '@shared/world/terrain-delta.ts';
import { buildGraded, GRADED_BANDS, gradedIndex, SampleCache, snapCentre, snapOf, type GradedMesh, type Tier } from './terrain-graded';
import { V1_LIE, bakeLie, meadowOn } from '@shared/world/v1-meadow-lie.ts'; // W121

/**
 * T-36 W6 — the v2 terrain as one graded mesh that follows the camera (./terrain-graded.ts).
 * The first grid is built on the page at load (it is smaller than the old uniform grid, so load gets faster); later
 * grids are built in a worker when the camera has moved more than one coarse step, then blended in over MORPH_SEC.
 * Applying a grid is a few typed-array copies, so walking never waits for terrain work.
 * Debug: `window.__tfTerrain` (stats below).
 */
export const terrainLodStats = {
  tier: '' as string,
  verts: 0,
  cx: 0,
  cz: 0,
  builds: 0,
  /** worker time of the last build, ms */
  lastMs: 0,
  lastHits: 0,
  lastMisses: 0,
  /** page time of the first (load) build, ms */
  loadMs: 0,
  /** longest page-side apply/morph step, ms */
  maxApplyMs: 0,
  pending: false,
  morphing: false,
  worker: false,
  /** largest vertex height change of the last recentre (what the morph blends instead of popping), m */
  lastMaxDelta: 0,
};

const MORPH_SEC = 0.6;

interface Built {
  type: 'built';
  id: number;
  mesh: GradedMesh;
  from: Float32Array | null;
  ms: number;
  hits: number;
  misses: number;
}

export function createGradedTerrainGeometry(
  game: Game,
  w2: World2Model,
  quality: Tier,
  half: number,
): { geo: THREE.BufferGeometry; attach: (mesh: THREE.Mesh) => void; applyDelta: (d: TerrainDelta) => void } {
  const bands = GRADED_BANDS[quality];
  const snap = snapOf(bands);
  const t0 = performance.now();
  const meadow = meadowOn(globalThis.location?.search ?? ''); // W121 V2-MEADOW-MACRO
  const lie = meadow ? bakeLie((x, z) => game.heightAt(x, z), game.state.seed, game.state.mapId, half, V1_LIE.texelV2) : null;
  const sampler = { heightAt: game.heightAt, regionAt: (x: number, z: number) => w2.regionAt(x, z), waterLevel: game.waterLevel, lake: game.state.lake, riverAt: (x: number, z: number) => w2.riverAt(x, z), lie };
  const pp = game.state.player.position;
  let cx = snapCentre(pp.x, bands);
  let cz = snapCentre(pp.z, bands);
  const first = buildGraded(bands, cx, cz, half, new SampleCache(sampler), sampler);
  const n = first.n;
  const geo = new THREE.BufferGeometry();
  const posA = new THREE.BufferAttribute(first.pos, 3).setUsage(THREE.DynamicDrawUsage);
  const norA = new THREE.BufferAttribute(first.nor, 3, true).setUsage(THREE.DynamicDrawUsage);
  const uvA = new THREE.BufferAttribute(first.uv, 2).setUsage(THREE.DynamicDrawUsage);
  const splatA = new THREE.BufferAttribute(first.splat, 3, true).setUsage(THREE.DynamicDrawUsage);
  const tintA = new THREE.BufferAttribute(first.tint, 3).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posA);
  geo.setAttribute('normal', norA);
  geo.setAttribute('uv', uvA);
  geo.setAttribute('splat', splatA);
  geo.setAttribute('tint', tintA);
  geo.setIndex(new THREE.BufferAttribute(gradedIndex(n), 1));
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  Object.assign(terrainLodStats, { tier: quality, verts: n * n, cx, cz, builds: 1, loadMs: Math.round(performance.now() - t0), maxApplyMs: 0, pending: false, morphing: false });
  (globalThis as unknown as { __tfTerrain?: typeof terrainLodStats }).__tfTerrain = terrainLodStats;
  if (lie) { // W121 QA: the spread of the macro-tinted grass (red channel) on the first grid
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < first.tint.length; i += 3) { lo = Math.min(lo, first.tint[i]!); hi = Math.max(hi, first.tint[i]!); }
    (globalThis as unknown as { __tfMeadow?: unknown }).__tfMeadow = { on: true, v2: true, redMin: lo, redMax: hi, verts: first.tint.length / 3 };
  }

  let worker: Worker | null = null;
  try {
    worker = new Worker(new URL('./terrain-worker.ts', import.meta.url), { type: 'module' });
    worker.postMessage({ type: 'init', seed: game.state.seed, mapId: game.state.mapId, tier: quality, half, last: { ...first, nor: undefined, uv: undefined, splat: undefined, tint: undefined }, meadow });
    terrainLodStats.worker = true;
  } catch {
    worker = null; // no worker: the first grid stays (it still covers the whole world, coarser far from the start)
  }
  let reqId = 0;
  // one grid applied per tick, in order (each `from` is the grid before it, so none may be skipped)
  const inbox: Built[] = [];
  if (worker) worker.onmessage = (e: MessageEvent<Built | { type: 'unchanged'; id: number }>) => {
    if (e.data.type === 'unchanged') terrainLodStats.pending = false;
    else inbox.push(e.data);
  };
  /** WE10b: newest earthworks delta not yet sent (sent when no build or morph is in flight, so the morph starts from what is shown). */
  let deltaOut: TerrainDelta | null = null;
  let seenRev = 0; // WE10c: the last earthworks revision handed to the worker
  geo.addEventListener('dispose', () => worker?.terminate());

  let morphFrom: Float32Array | null = null;
  let morphTo: Float32Array | null = null;
  let morphT = 0;
  let lastTick = performance.now();

  const tick = (camera: THREE.Camera) => {
    const now = performance.now();
    const dt = Math.min(0.1, (now - lastTick) / 1000);
    if (now - lastTick < 4) return; // several render passes per frame
    lastTick = now;
    const ed = game.state.terrainDelta; // WE10c: a committed earthwork (or a loaded one) reaches the drawn ground here
    if (ed && ed.rev > seenRev) {
      seenRev = ed.rev;
      deltaOut = ed;
    }
    const t1 = performance.now();
    if (inbox.length && !morphFrom) {
      const b: Built = inbox.shift()!;
      terrainLodStats.pending = inbox.length > 0;
      const m = b.mesh;
      cx = m.cx;
      cz = m.cz;
      morphTo = new Float32Array(n * n);
      for (let v = 0; v < n * n; v++) morphTo[v] = m.pos[v * 3 + 1]!;
      let maxD = 0;
      if (b.from)
        for (let v = 0; v < n * n; v++) {
          maxD = Math.max(maxD, Math.abs(morphTo[v]! - b.from[v]!));
          m.pos[v * 3 + 1] = b.from[v]!;
        }
      terrainLodStats.lastMaxDelta = Math.round(maxD * 100) / 100;
      morphFrom = b.from;
      morphT = 0;
      (posA.array as Float32Array).set(m.pos);
      (norA.array as Int8Array).set(m.nor);
      (uvA.array as Float32Array).set(m.uv);
      (splatA.array as Uint8Array).set(m.splat);
      (tintA.array as Float32Array).set(m.tint);
      for (const a of [posA, norA, uvA, splatA, tintA]) a.needsUpdate = true;
      geo.computeBoundingSphere();
      Object.assign(terrainLodStats, { cx, cz, builds: terrainLodStats.builds + 1, lastMs: Math.round(b.ms), lastHits: b.hits, lastMisses: b.misses });
    } else if (morphFrom && morphTo) {
      morphT = Math.min(1, morphT + dt / MORPH_SEC);
      const k = morphT * morphT * (3 - 2 * morphT);
      const p = posA.array as Float32Array;
      for (let v = 0; v < n * n; v++) p[v * 3 + 1] = morphFrom[v]! + (morphTo[v]! - morphFrom[v]!) * k;
      posA.needsUpdate = true;
      if (morphT >= 1) morphFrom = morphTo = null;
    }
    terrainLodStats.morphing = !!morphFrom;
    terrainLodStats.maxApplyMs = Math.max(terrainLodStats.maxApplyMs, performance.now() - t1);
    if (!worker || terrainLodStats.pending || morphFrom) return;
    if (deltaOut) {
      // The worker acknowledges every delta, even when no mesh changed. Keep one request in flight.
      terrainLodStats.pending = true;
      worker.postMessage({ type: 'delta', id: ++reqId, delta: deltaOut });
      deltaOut = null;
      return;
    }
    const cam = camera.getWorldPosition(TMP);
    if (Math.max(Math.abs(cam.x - cx), Math.abs(cam.z - cz)) <= snap) return;
    terrainLodStats.pending = true;
    worker.postMessage({ type: 'build', id: ++reqId, cx: snapCentre(cam.x, bands), cz: snapCentre(cam.z, bands) });
  };

  return {
    geo,
    attach(mesh) {
      mesh.onBeforeRender = (_r, _s, camera) => tick(camera);
    },
    applyDelta(d) {
      deltaOut = d;
    },
  };
}

const TMP = new THREE.Vector3();
