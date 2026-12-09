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
import { buildGoldenScene, GOLDEN, GOLDEN_SCENES, goldenBenchSpots, type GoldenGame, type GoldenRiver } from '../shared/world/golden-scene.ts';
import { WD_CONTRACT } from '../shared/world/bench-contract.ts';
import { STABLE } from '../shared/world/stables.ts';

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
  /** Bilinear height from the quantised grid (the same lookup as godot/scripts/world.gd height_at). */
  const gridAt = (x: number, z: number) => {
    const fx = Math.min(Math.max((x - w.minX) / cell, 0), n - 1.001);
    const fz = Math.min(Math.max((z - w.minZ) / cell, 0), n - 1.001);
    const ix = Math.floor(fx);
    const iz = Math.floor(fz);
    const tx = fx - ix;
    const tz = fz - iz;
    const at = (i: number, j: number) => min + q[j * n + i]! * step;
    const a = at(ix, iz) + (at(ix + 1, iz) - at(ix, iz)) * tx;
    const b = at(ix, iz + 1) + (at(ix + 1, iz + 1) - at(ix, iz + 1)) * tx;
    return a + (b - a) * tz;
  };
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
      .map((r) => ({ id: r.id, width: r.width, pts: r.pts.filter((p) => inWin(p.x, p.z, 8)).map((p) => [r2(p.x), r2(p.z), r2(p.surface)]) }))
      .filter((r) => r.pts.length > 1),
    // M1d: the fields godot/scripts/world.gd reads, so the Godot client (and its WD bench) can load the window as a world
    half: w.half,
    origin: [w.cx, w.cz],
    heightFile: `golden-height-v${GOLDEN.worldV}-s${GOLDEN.seed}`,
    lakeRadius: ctx.lakeRadius,
    deco: [] as number[][],
    buildings: [
      ...scene.village.buildings.map((b) => ({ type: b.type, x: b.x, z: b.z, rot: b.rot, r: SOLID_R[b.type as keyof typeof SOLID_R] ?? 0, village: scene.village.id })),
      // the stable as one box the size of its paddock (r ≈ half the paddock diagonal / 1.5, see world.gd side = r·1.5)
      { type: 'stable', x: scene.stable.x, z: scene.stable.z, rot: scene.stable.yaw, r: r2(Math.max(STABLE.w, STABLE.d) / 1.5), village: scene.village.id },
    ],
    spawn: { x: goldenBenchSpots(scene.checkpoints)[0]!.px, z: goldenBenchSpots(scene.checkpoints)[0]!.pz, yaw: goldenBenchSpots(scene.checkpoints)[0]!.heading },
    // spots + the exported grid's ground there (gy, bilinear like world.gd height_at: the Godot test checks its
    // origin-offset lookup against it; tests/world-m1d-golden-bench.test.ts checks the grid against the game's heightAt)
    bench: { contract: { ...WD_CONTRACT, scenes: GOLDEN_SCENES }, spots: goldenBenchSpots(scene.checkpoints).map((p) => ({ ...p, gy: r2(gridAt(p.px, p.pz)) })) },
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
