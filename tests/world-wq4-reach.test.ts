/**
 * WORLD WQ4 A1 — reachability + density audit on both maps (v1 and v2, two seeds each). An on-foot flood fill from the
 * camp over the nav grid (bridges and fords as the walkers use them, the ferry joining its two piers) must reach every
 * village centre, stable gate, hitching rail, pier, quest site and (v2) trail-graph node. Density along the real routes
 * from the camp to each village is measured and written to docs/audit/WQ4-A1-reach-density.md when WQ4_REPORT=1.
 */
import { describe, expect, it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { createGame } from '../shared/index.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { findPath, navReach } from '../shared/world/path.ts';
import { questSites, questSitesV2 } from '../shared/quest-sites.ts';
import { stableGate, stables } from '../shared/world/stables.ts';
import { rails } from '../shared/world/horse-hitch.ts';
import { piers } from '../shared/world/docks.ts';
import { roadsideSights } from '../shared/world/roadside.ts';

type T = { id: string; x: number; z: number };
const WORLDS = [
  { worldV: 1 as const, seed: 1, mapId: 'moontrail' as const },
  { worldV: 1 as const, seed: 42, mapId: 'moontrail' as const },
  { worldV: 1 as const, seed: 7, mapId: 'florida' as const },
  { worldV: 2 as const, seed: 7, mapId: 'moontrail' as const },
  { worldV: 2 as const, seed: 42, mapId: 'moontrail' as const },
  { worldV: 2 as const, seed: 7, mapId: 'florida' as const },
];
const lines: string[] = [];

describe('WQ4 A1 reach + density', () => {
  for (const w of WORLDS) {
    it(`v${w.worldV} ${w.mapId} seed ${w.seed}: everything is reachable on foot from the camp`, () => {
      const g = createGame({ seed: w.seed, worldV: w.worldV, mapId: w.mapId } as never);
      g.tick(0.5);
      const st = g.state;
      const c = createHeightContext(w.seed, st.mapId, w.worldV);
      const pp = piers(st, c) ?? [];
      const targets: T[] = [
        ...st.villages.map((v) => ({ id: `village:${v.id}`, x: v.center.x, z: v.center.z })),
        ...stables(st).map((s) => ({ id: s.id, ...stableGate(s) })),
        ...rails(st).map((r) => ({ id: r.id, x: r.x, z: r.z })),
        ...pp.map((q) => ({ id: `pier:${q.id}`, ...q.shore })),
        ...(w.worldV === 2 ? questSitesV2(w.seed, st.mapId) : questSites(1)).map((q) => ({ id: `quest:${q.id}`, x: q.x, z: q.z })),
        ...(c.world2 ? [...c.world2.nodes.values()].map((n) => ({ id: `node:${n.id}`, x: n.x, z: n.z })) : []),
        ...roadsideSights(c).map((q) => ({ id: q.id, x: q.x, z: q.z })), // WQ4 A2
      ];
      const links: [{ x: number; z: number }, { x: number; z: number }][] = pp.length === 2 ? [[pp[0]!.shore, pp[1]!.shore]] : [];
      const reach = navReach(c, [st.camp], links);
      const missed = targets.filter((t) => !reach.reached(t.x, t.z)).map((t) => `${t.id} (${Math.round(t.x)}, ${Math.round(t.z)})`);

      // density along the real routes camp → each village
      const interest = targets.filter((t) => !t.id.startsWith('village:'));
      const res = st.resources;
      let routeM = 0, nearI = 0, nearR = 0, longest = 0, longestTo = '';
      const perVillage: string[] = [];
      for (const v of st.villages) {
        const r = findPath(c, st.camp, v.center);
        if (!r.ok) continue;
        let run = 0, len = 0;
        const pts = r.points;
        const seenI = new Set<string>();
        for (let k = 1; k < pts.length; k++) {
          const a = pts[k - 1]!, b = pts[k]!;
          const d = Math.hypot(b.x - a.x, b.z - a.z);
          for (let s = 0; s < d; s += 10) {
            const x = a.x + ((b.x - a.x) * s) / d, z = a.z + ((b.z - a.z) * s) / d;
            const near = interest.filter((t) => Math.hypot(t.x - x, t.z - z) < 60);
            near.forEach((t) => seenI.add(t.id));
            const vill = st.villages.some((q) => Math.hypot(q.center.x - x, q.center.z - z) < 60);
            run = near.length || vill ? 0 : run + 10;
            if (run > longest) { longest = run; longestTo = v.id; }
            nearR += res.filter((n) => Math.abs(n.x - x) < 25 && Math.abs(n.z - z) < 25).length > 0 ? 1 : 0;
          }
          len += d;
        }
        routeM += len;
        nearI += seenI.size;
        perVillage.push(`${v.id} ${Math.round(len)} m / ${seenI.size} sights`);
      }
      const km = routeM / 1000;
      lines.push(
        `| v${w.worldV} ${w.mapId} s${w.seed} | ${targets.length} | ${reach.cells * 16 / 1e6 > 0 ? (reach.cells * 16 / 1e6).toFixed(2) : '0'} km² | ${missed.length ? missed.join('; ') : 'none'} | ${km.toFixed(1)} km | ${(nearI / Math.max(km, 0.01)).toFixed(1)} | ${(nearR / Math.max(routeM / 10, 1) * 100).toFixed(0)} % | ${longest} m (to ${longestTo}) | ${perVillage.join(', ')} |`,
      );
      // the fill really blocks: the middle of the lake is not walkable ground
      expect(reach.reached(c.lake.x, c.lake.z)).toBe(false);
      if (w.worldV === 2) {
        // density guards for the default map (numbers from the 2026-12-07 audit, with room): no long empty walk
        expect(nearI / km).toBeGreaterThan(8);
        expect(longest).toBeLessThanOrEqual(120); // A2 roadside sights: was 150–160 m in A1
      }
      expect(missed, `unreachable in v${w.worldV} ${w.mapId} s${w.seed}`).toEqual([]);
    });
  }

  it('report', () => {
    if (process.env.WQ4_REPORT !== '1') return;
    writeFileSync('docs/audit/WQ4-A1-table.md', ['| world | targets | walkable area | unreachable | routes camp→villages | sights / km | route with resources in reach | longest empty stretch | per village |', '|---|---|---|---|---|---|---|---|---|', ...lines].join('\n') + '\n');
  });
});
