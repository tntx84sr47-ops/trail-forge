/**
 * WORLD W-C3a — thin adapter over three-pinata (MIT, github.com/dgreenheck/three-pinata; docs/oss/REGISTRY.md):
 * Voronoi fracture of a mesh into pieces, for cosmetic destruction (a mined-out rock bursting, chunks off a damaged
 * wall). Cosmetic only: the rules (shared/) never see pieces, so rooms, saves and replays are unaffected.
 *
 * Fracturing costs ~10–30 ms per mesh on a desktop (measured, docs/qa/WC3-FRACTURE.md) — too much for the frame a rock
 * breaks on a phone. So pieces are made once per shape (a cache key: our rocks come in 3 shapes) in idle time and
 * reused by every rock of that shape; `pieces()` returns null until they are ready (the caller falls back to the
 * old shrink). Seeded: the same key + seed always gives the same pieces.
 */
import * as THREE from 'three';
import { DestructibleMesh, FractureOptions } from '@dgreenheck/three-pinata';

export interface FracturePiece {
  /** Piece geometry, centred on its own origin; two groups: 0 = outer surface, 1 = fresh inner face. Shared: never dispose. */
  geometry: THREE.BufferGeometry;
  /** Where the piece sat inside the unbroken mesh (mesh-local). */
  offset: THREE.Vector3;
}

export interface FractureSpec {
  /** Builds the unbroken geometry (called once per key). */
  make: () => THREE.BufferGeometry;
  count: number;
  seed: number;
  /** '3D' for solid lumps (rocks), '2.5D' for flat things (walls, planks). */
  mode?: '3D' | '2.5D';
}

export const fractureStats = { made: 0, ms: 0, pending: 0 };

const cache = new Map<string, FracturePiece[]>();
const queued = new Set<string>();
const MAT = new THREE.MeshBasicMaterial();

/** Fracture now (blocking). Prefer `pieces()` + `prewarm()` in the render loop. */
export function fractureNow(key: string, spec: FractureSpec): FracturePiece[] {
  const hit = cache.get(key);
  if (hit) return hit;
  const t0 = performance.now();
  const mesh = new DestructibleMesh(spec.make(), MAT, MAT);
  const frags = mesh.fracture(
    new FractureOptions({ fractureMethod: 'voronoi', fragmentCount: spec.count, voronoiOptions: { mode: spec.mode ?? '3D' }, seed: spec.seed }),
  );
  const out = frags.map((f) => ({ geometry: f.geometry, offset: f.position.clone() }));
  mesh.geometry.dispose();
  fractureStats.made++;
  fractureStats.ms += performance.now() - t0;
  cache.set(key, out);
  return out;
}

const idle: (cb: () => void) => void =
  typeof globalThis.requestIdleCallback === 'function'
    ? (cb) => globalThis.requestIdleCallback(() => cb(), { timeout: 2000 })
    : (cb) => setTimeout(cb, 50);

/** Make the pieces for `key` in idle time (once). */
export function prewarm(key: string, spec: FractureSpec): void {
  if (cache.has(key) || queued.has(key)) return;
  queued.add(key);
  fractureStats.pending++;
  idle(() => {
    queued.delete(key);
    fractureStats.pending--;
    try {
      fractureNow(key, spec);
    } catch {
      cache.set(key, []); // a shape the fracturer cannot handle: never retry, the caller keeps its fallback
    }
  });
}

/** The pieces for `key` if ready (null: not yet — `prewarm` is queued; [] = this shape cannot break, use a fallback). */
export function pieces(key: string, spec: FractureSpec): FracturePiece[] | null {
  const hit = cache.get(key);
  if (hit) return hit;
  prewarm(key, spec);
  return null;
}
