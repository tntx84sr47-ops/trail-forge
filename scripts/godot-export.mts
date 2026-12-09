/**
 * WORLD W-B1: export a world from shared/ (the same rules the web client and the room server use) for the Godot pilot.
 * Run: npx tsx scripts/godot-export.mts [seed=42] [worldV=1] [outDir=godot/data]
 * Writes godot/data/world-v<V>-s<seed>.json (meta, lake, trees, rocks, buildings, spawn) and
 *        godot/data/height-v<V>-s<seed>.bin (little-endian uint16 heights, row-major z then x, h = min + q·step).
 * The Godot client (godot/scripts/world.gd) rebuilds terrain, water, trees, rocks and houses from these two files.
 */
import { writeFileSync } from 'node:fs';
import { createGame } from '../shared/create-game.ts';
import { SOLID_R } from '../shared/world/village-solids.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { benchSpots, WD_CONTRACT } from '../shared/world/bench-contract.ts';

export function exportWorld(seed: number, worldV: 1 | 2, cell = 2) {
  const g = createGame({ seed, worldV });
  const st = g.state;
  const half = worldV === 2 ? 990 : 800;
  const n = Math.floor((2 * half) / cell) + 1;
  const hs = new Float32Array(n * n);
  let min = Infinity;
  let max = -Infinity;
  for (let iz = 0; iz < n; iz++)
    for (let ix = 0; ix < n; ix++) {
      const h = g.heightAt(-half + ix * cell, -half + iz * cell);
      hs[iz * n + ix] = h;
      if (h < min) min = h;
      if (h > max) max = h;
    }
  const step = (max - min) / 65535 || 1;
  const q = new Uint16Array(n * n);
  for (let i = 0; i < hs.length; i++) q[i] = Math.round((hs[i]! - min) / step);
  const r2 = (v: number) => Math.round(v * 100) / 100;
  const ctx = createHeightContext(seed, 'moontrail', worldV);
  // decorative forest: the web client scatters GLB trees with the same rules (client/src/render/glb-forest.ts: not by the
  // camp, 5.5 m < ground < 22 m, ≥ 98 m from the lake); positions here use their own seeded rng (similar, not identical)
  let a = (seed * 31) >>> 0;
  const rnd = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const deco: number[][] = [];
  const nearBuilding = (x: number, z: number) => st.villages.some((v) => Math.hypot(x - v.center.x, z - v.center.z) < v.radius + 4);
  for (let guard = 0; deco.length < 1400 && guard < 60000; guard++) {
    const x = (rnd() - 0.5) * 2 * (half - 20);
    const z = (rnd() - 0.5) * 2 * (half - 20);
    const y = g.heightAt(x, z);
    if (y < 5.5 || y > 22 || Math.hypot(x - ctx.lake.x, z - ctx.lake.z) < 98 || Math.hypot(x - ctx.camp.x, z - ctx.camp.z) < 10 || nearBuilding(x, z)) continue;
    deco.push([r2(x), r2(z), r2(0.8 + rnd() * 0.6), r2(rnd() * Math.PI * 2)]);
  }
  const meta = {
    format: 'trail-frontier-godot-world/1',
    seed,
    worldV,
    half,
    cell,
    n,
    hMin: min,
    hStep: step,
    waterLevel: g.waterLevel,
    lake: { x: r2(st.lake.x), z: r2(st.lake.z) },
    lakeRadius: ctx.lakeRadius,
    camp: { x: r2(ctx.camp.x), z: r2(ctx.camp.z) },
    spawn: { x: r2(st.player.position.x), z: r2(st.player.position.z), yaw: r2(st.player.yaw) },
    trees: st.resources.filter((r) => r.kind === 'tree' && r.hp > 0).map((r) => [r2(r.x), r2(r.z)]),
    /** decorative forest [x, z, scale, yaw]: drawn, solid trunks in Godot (Jolt), not harvestable */
    deco,
    rocks: st.resources.filter((r) => r.kind === 'stone' && r.hp > 0).map((r) => [r2(r.x), r2(r.z)]),
    buildings: st.villages.flatMap((v) =>
      v.buildings.filter((b) => b.stage === 'done').map((b) => ({ type: b.type, x: r2(b.x), z: r2(b.z), rot: r2(b.rot), r: SOLID_R[b.type] ?? 0, village: v.id })),
    ),
    villages: st.villages.map((v) => ({ id: v.id, x: r2(v.center.x), z: r2(v.center.z), radius: r2(v.radius) })),
    /** M1a: the WD benchmark contract and its spots — computed exactly as the web `?bench=1` does (shared picker) */
    bench: {
      contract: WD_CONTRACT,
      spots: benchSpots(
        {
          camp: st.camp,
          lake: st.lake,
          trees: st.resources.filter((r) => r.kind === 'tree' && r.hp > 0).map((r) => [r.x, r.z] as const),
          villages: st.villages.map((v) => v.center),
        },
        (x, z) => g.heightAt(x, z),
      ).map((s) => ({ name: s.name, px: Math.round(s.px * 1e4) / 1e4, pz: Math.round(s.pz * 1e4) / 1e4, heading: Math.round(s.heading * 1e6) / 1e6 })),
    },
  };
  return { meta, bin: Buffer.from(q.buffer), heightAt: g.heightAt };
}

const isMain = process.argv[1]?.endsWith('godot-export.mts');
if (isMain) {
  const seed = Number(process.argv[2] ?? 42);
  const worldV = Number(process.argv[3] ?? 1) === 2 ? 2 : 1;
  const { meta, bin } = exportWorld(seed, worldV);
  const out = (process.argv[4] ?? 'godot/data').replace(/\/+$/, '');
  const base = `${out}/world-v${worldV}-s${seed}`;
  writeFileSync(`${base}.json`, JSON.stringify(meta));
  writeFileSync(`${out}/height-v${worldV}-s${seed}.bin`, bin);
  console.log(`${base}.json: ${meta.n}² heights (${(bin.length / 1024).toFixed(0)} KB), ${meta.trees.length} trees + ${meta.deco.length} deco, ${meta.rocks.length} rocks, ${meta.buildings.length} buildings, water ${meta.waterLevel.toFixed(2)}, lake r ${meta.lakeRadius}`);
}
