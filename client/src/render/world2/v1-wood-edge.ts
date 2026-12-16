/**
 * WORLD W139 V1-WOOD-EDGE — the GPU side is the forest's own: the edge plants (v1-woodland.ts v1WoodEdge) go into the
 * glb-forest instance buckets of templates it already loaded (bush, low plant, birch / pine / oak), so the forest edge
 * costs instances, not draw calls. Each spot is checked like any tree there (dry ground in the tree band, not by the lake,
 * not in a brook). QA: window.__tfWoodEdge { planned, placed, byKind, woods, spots }.
 */
import * as THREE from 'three';
import type { Game } from '@shared/index.ts';
import { v1WoodEdge } from './v1-woodland.ts';

/** The edge plants' matrices: glb-forest gives them no tree collider (walk-through undergrowth; the colliders, and the
 *  LIVEOPS sites placed from them, stay exactly as before). */
export const woodEdgeMats = new WeakSet<THREE.Matrix4>();

export const woodEdgeQa = { planned: 0, placed: 0, byKind: {} as Record<string, number>, woods: [] as string[], spots: [] as { wood: string; x: number; z: number }[] };
if (typeof window !== 'undefined') (window as unknown as { __tfWoodEdge?: unknown }).__tfWoodEdge = woodEdgeQa;

/** Add the edge plants to the buckets (no colliders: see woodEdgeMats); returns how many were placed. */
export function v1WoodEdgeInto(game: Game, buckets: Map<string, THREE.Matrix4[]>, ok: (x: number, z: number) => boolean): number {
  const st = game.state;
  const plants = v1WoodEdge(st as never);
  woodEdgeQa.planned = plants.length;
  woodEdgeQa.byKind = {};
  woodEdgeQa.woods = [...new Set(plants.map((p) => p.wood))];
  woodEdgeQa.spots = [];
  const urls = [...buckets.keys()];
  const dummy = new THREE.Object3D();
  let placed = 0;
  for (const p of plants) {
    const url = urls.find((u) => p.want.test(u));
    if (!url) continue;
    const y = game.heightAt(p.x, p.z);
    if (y < 5.5 || y > 22 || Math.hypot(p.x - st.lake.x, p.z - st.lake.z) < 98 || !ok(p.x, p.z)) continue; // as glb-forest's tryPlace
    dummy.position.set(p.x, y, p.z);
    dummy.rotation.set(0, p.rot, 0);
    dummy.scale.setScalar(p.s);
    dummy.updateMatrix();
    const m = dummy.matrix.clone();
    woodEdgeMats.add(m);
    buckets.get(url)!.push(m);
    const k = url.replace(/^.*\//, '').replace(/\.glb$/, '');
    woodEdgeQa.byKind[k] = (woodEdgeQa.byKind[k] ?? 0) + 1;
    placed++;
    if (woodEdgeQa.spots.length < 400) woodEdgeQa.spots.push({ wood: p.wood, x: Math.round(p.x * 10) / 10, z: Math.round(p.z * 10) / 10 });
  }
  woodEdgeQa.placed = placed;
  return placed;
}
