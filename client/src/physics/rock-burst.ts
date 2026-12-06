/**
 * WORLD W-C3b — a mined-out rock bursts into pieces instead of shrinking away. Cosmetic only: the rules already
 * removed the node and tossed the stone onto the ground (ITEMS drops); here the rock breaks along Voronoi cells
 * (three-pinata via ./fracture.ts), the pieces jump apart, bounce on the terrain, come to rest and sink out after a
 * few seconds. Pieces per rock shape are made once in idle time; until they are ready the old shrink is shown.
 */
import * as THREE from 'three';
import type { GameEvent } from '../../../shared/types.ts';
import { pieces, prewarm, type FractureSpec } from './fracture';
import { PieceFx } from './pieces';
import { modelKitReady, rockMaterial } from '../render/models';

const SHAPES = 3;

/** A lumpy rock (deterministic per shape), about the size of a rock node just before it breaks. */
function rockShape(i: number): () => THREE.BufferGeometry {
  return () => {
    const g = new THREE.IcosahedronGeometry(0.42, 1);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k);
      const y = p.getY(k);
      const z = p.getZ(k);
      const n = 1 + 0.16 * Math.sin(x * 9.1 + i * 2.3) * Math.cos(z * 7.7 - i) + 0.08 * Math.sin(y * 13 + i * 5);
      p.setXYZ(k, x * n * 1.2, y * n * 0.62, z * n * 1.05);
    }
    // three-pinata wants a welded mesh (shared vertices); IcosahedronGeometry is non-indexed
    g.deleteAttribute('normal');
    g.deleteAttribute('uv');
    const w = mergeVerts(g);
    w.computeVertexNormals();
    return w;
  };
}

/** Weld identical positions into an indexed geometry (enough for a closed icosphere). */
function mergeVerts(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const p = g.attributes.position as THREE.BufferAttribute;
  const map = new Map<string, number>();
  const pos: number[] = [];
  const idx: number[] = [];
  for (let k = 0; k < p.count; k++) {
    const key = `${p.getX(k).toFixed(5)},${p.getY(k).toFixed(5)},${p.getZ(k).toFixed(5)}`;
    let j = map.get(key);
    if (j === undefined) {
      j = pos.length / 3;
      map.set(key, j);
      pos.push(p.getX(k), p.getY(k), p.getZ(k));
    }
    idx.push(j);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((pos.length / 3) * 2).fill(0), 2));
  out.setIndex(idx);
  return out;
}

const specOf = (i: number): FractureSpec => ({ make: rockShape(i), count: 9, seed: 101 + i, mode: '3D' });

const INNER = new THREE.MeshLambertMaterial({ color: 0xa8a092 }); // fresh broken stone, lighter than the weathered skin
const OUTER_FALLBACK = new THREE.MeshLambertMaterial({ color: 0x8a8a86 });

/** Node ids whose rock burst (ResourceView hides them at once instead of shrinking; cleared when the node is back). */
export const burstNodes = new Set<string>();

export class RockBurst {
  private readonly fx = new PieceFx(4.5, 1.0);
  readonly group = this.fx.group;
  readonly stats = { bursts: 0, pieces: 0, fallback: 0 };

  constructor() {
    for (let i = 0; i < SHAPES; i++) prewarm(`rock${i}`, specOf(i));
  }

  /** Game events: a stone node mined out (gatherHit felled) bursts at its spot. */
  handle(ev: GameEvent, nodeAt: (x: number, z: number) => string | null): void {
    if (ev.type !== 'gatherHit' || !ev.felled || ev.kind !== 'stone') return;
    const id = nodeAt(ev.x, ev.z);
    const shape = Math.abs(Math.round(ev.x * 7 + ev.z * 13)) % SHAPES;
    const ps = pieces(`rock${shape}`, specOf(shape));
    if (!ps || !ps.length) {
      this.stats.fallback++;
      return; // not ready yet: the old shrink shows
    }
    if (id) burstNodes.add(id);
    this.stats.bursts++;
    const outer = modelKitReady() ? rockMaterial() : OUTER_FALLBACK;
    // the event is 1 m above the node; the rock's middle sits ~0.25 m up
    this.stats.pieces += this.fx.spawn(ps, [outer, INNER], new THREE.Vector3(ev.x, ev.y - 1 + 0.25, ev.z), { push: 2.2, lift: 3 });
  }

  update(dt: number, heightAt: (x: number, z: number) => number): void {
    this.fx.update(dt, heightAt);
  }

  get active(): number {
    return this.fx.active;
  }
}
