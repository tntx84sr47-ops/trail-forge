/**
 * T-36 W6 — builds the graded v2 terrain grid off the main thread (see ./terrain-graded.ts, ./terrain-builder.ts).
 * Messages in:  { type: 'init', seed, mapId, tier, half, last?, delta? }, { type: 'build', id, cx, cz },
 *               { type: 'delta', id, delta } (WE10b: earthworks; rebuilds at the current centre when tiles changed).
 * Messages out: { type: 'built', id, mesh, from, ms, hits, misses } (typed arrays transferred),
 *               or { type: 'unchanged', id } for a delta that does not require a rebuild.
 * The worker keeps the last grid it sent, so `from` (old surface under the new vertices) matches what the page shows.
 */
import { createHeightContext } from '@shared/terrain.ts';
import type { MapId } from '@shared/types.ts';
import type { TerrainDelta } from '@shared/world/terrain-delta.ts';
import type { GradedMesh, Tier } from './terrain-graded';
import { createGradedBuilder, type GradedBuilder } from './terrain-builder';
import { V1_LIE, bakeLie } from '@shared/world/v1-meadow-lie.ts'; // W121

let builder: GradedBuilder | null = null;

type In =
  | { type: 'init'; seed: number; mapId: MapId; tier: Tier; half: number; last?: GradedMesh; delta?: TerrainDelta | null; meadow?: boolean }
  | { type: 'build'; id: number; cx: number; cz: number }
  | { type: 'delta'; id: number; delta: TerrainDelta };

function send(id: number, cx: number, cz: number): void {
  const t0 = performance.now();
  const { mesh, from, hits, misses } = builder!.build(cx, cz);
  const ms = performance.now() - t0;
  const transfer: ArrayBuffer[] = [mesh.pos.buffer, mesh.nor.buffer, mesh.uv.buffer, mesh.splat.buffer, mesh.tint.buffer, mesh.xs.buffer, mesh.zs.buffer];
  if (from) transfer.push(from.buffer);
  (self as unknown as Worker).postMessage({ type: 'built', id, mesh, from, ms, hits, misses }, transfer);
}

self.onmessage = (e: MessageEvent<In>) => {
  const m = e.data;
  if (m.type === 'init') {
    const ctx = createHeightContext(m.seed, m.mapId, 2);
    const lie = m.meadow ? bakeLie((x, z) => ctx.heightAt(x, z), m.seed, m.mapId, m.half, V1_LIE.texelV2) : null; // W121: same field as the main thread
    builder = createGradedBuilder(ctx, m.tier, m.half, m.last ?? null, m.delta ?? null, lie);
    return;
  }
  if (!builder) return;
  if (m.type === 'build') return send(m.id, m.cx, m.cz);
  const keys = builder.applyDelta(m.delta);
  const c = builder.centre();
  if (keys && keys.length && c) send(m.id, c.cx, c.cz);
  else (self as unknown as Worker).postMessage({ type: 'unchanged', id: m.id });
};
