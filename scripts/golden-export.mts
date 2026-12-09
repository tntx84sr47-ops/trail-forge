/**
 * WORLD M1b: export the Golden Scene window (shared/world/golden-scene.ts) for the Godot client.
 * Run: npx tsx scripts/golden-export.mts [outDir=godot/data]
 * Writes godot/data/golden-v2-s42.json (contract, window, checkpoints, presets, village + stable, ford, river polylines,
 *        trees, rocks) and godot/data/golden-height-v2-s42.bin (little-endian uint16 heights of the window only,
 *        row-major z then x, h = hMin + q·hStep). This is data only: the native scene is assembled after the WD-4 gate.
 */
import { writeFileSync } from 'node:fs';
import { createGame } from '../shared/create-game.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { SOLID_R } from '../shared/world/village-solids.ts';
import { buildGoldenScene, GOLDEN, type GoldenGame, type GoldenRiver } from '../shared/world/golden-scene.ts';

export function exportGolden(cell = 2) {
  const ctx = createHeightContext(GOLDEN.seed, GOLDEN.mapId, GOLDEN.worldV);
  const rivers = (ctx.world2?.rivers ?? []) as unknown as GoldenRiver[];
  const g = createGame({ seed: GOLDEN.seed, worldV: GOLDEN.worldV, mapId: GOLDEN.mapId });
  const scene = buildGoldenScene(g as unknown as GoldenGame, rivers, ctx.waterLevel);
  const w = scene.window;
  const n = Math.floor((2 * w.half) / cell) + 1;
  const hs = new Float32Array(n * n);
  let min = Infinity;
  let max = -Infinity;
  for (let iz = 0; iz < n; iz++)
    for (let ix = 0; ix < n; ix++) {
      const h = g.heightAt(w.minX + ix * cell, w.minZ + iz * cell);
      hs[iz * n + ix] = h;
      if (h < min) min = h;
      if (h > max) max = h;
    }
  const step = (max - min) / 65535 || 1;
  const q = new Uint16Array(n * n);
  for (let i = 0; i < hs.length; i++) q[i] = Math.round((hs[i]! - min) / step);
  const r2 = (v: number) => Math.round(v * 100) / 100;
  const inWin = (x: number, z: number, m = 0) => x >= w.minX - m && x <= w.maxX + m && z >= w.minZ - m && z <= w.maxZ + m;
  const meta = {
    format: 'trail-frontier-golden-scene/1',
    ...scene,
    village: { ...scene.village, buildings: scene.village.buildings.map((b) => ({ ...b, r: SOLID_R[b.type as keyof typeof SOLID_R] ?? 0 })) },
    cell,
    n,
    hMin: min,
    hStep: step,
    waterLevel: ctx.waterLevel,
    lake: { x: r2(ctx.lake.x), z: r2(ctx.lake.z), r: ctx.lakeRadius },
    /** river centre lines inside the window (+ one step outside), [x, z, surface] */
    rivers: rivers
      .map((r) => ({ id: r.id, pts: r.pts.filter((p) => inWin(p.x, p.z, 8)).map((p) => [r2(p.x), r2(p.z), r2(p.surface)]) }))
      .filter((r) => r.pts.length > 1),
  };
  return { meta, bin: Buffer.from(q.buffer) };
}

const isMain = process.argv[1]?.endsWith('golden-export.mts');
if (isMain) {
  const { meta, bin } = exportGolden();
  const out = (process.argv[2] ?? 'godot/data').replace(/\/+$/, '');
  const tag = `v${GOLDEN.worldV}-s${GOLDEN.seed}`;
  writeFileSync(`${out}/golden-${tag}.json`, JSON.stringify(meta));
  writeFileSync(`${out}/golden-height-${tag}.bin`, bin);
  console.log(
    `${out}/golden-${tag}.json: window ${meta.window.minX}..${meta.window.maxX} x ${meta.window.minZ}..${meta.window.maxZ}, ${meta.n}² heights (${(bin.length / 1024).toFixed(0)} KB), ` +
      `${meta.village.buildings.length} buildings (${meta.village.tier}), ${meta.trees.length} trees, ${meta.rocks.length} rocks, ${meta.rivers.length} river(s)`,
  );
}
