import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { createGame } from '../shared/create-game.ts';
import { benchCamera, benchSpots, frameStats, MATCHED_HEADER, matchedRow, WD_CONTRACT } from '../shared/world/bench-contract.ts';

/** M1a (owner APPLE-FIRST M1, WD-1..4): one bench contract for the web and the Godot client. */
const cols = (row: string) => row.split('|').length;

describe('M1a bench contract', () => {
  const g = createGame({ seed: WD_CONTRACT.seed, worldV: WD_CONTRACT.worldV, mapId: WD_CONTRACT.mapId });
  const st = g.state;
  const spots = benchSpots(
    { camp: st.camp, lake: st.lake, trees: st.resources.filter((r) => r.kind === 'tree' && r.hp > 0).map((r) => [r.x, r.z] as const), villages: st.villages.map((v) => v.center) },
    (x, z) => g.heightAt(x, z),
  );

  it('the committed Godot export carries the same spots the web bench picks (re-run scripts/godot-export.mts 42 1 if not)', () => {
    const meta = JSON.parse(readFileSync('godot/data/world-v1-s42.json', 'utf8'));
    expect(meta.seed).toBe(WD_CONTRACT.seed);
    expect(meta.worldV).toBe(WD_CONTRACT.worldV);
    expect(meta.bench.contract).toEqual(JSON.parse(JSON.stringify(WD_CONTRACT)));
    expect(meta.bench.spots.map((s: { name: string }) => s.name)).toEqual(spots.map((s) => s.name));
    for (const [i, s] of spots.entries()) {
      const m = meta.bench.spots[i];
      expect(Math.abs(m.px - s.px)).toBeLessThan(1e-3);
      expect(Math.abs(m.pz - s.pz)).toBeLessThan(1e-3);
      expect(Math.abs(m.heading - s.heading)).toBeLessThan(1e-5);
    }
    for (const n of WD_CONTRACT.scenes) expect(spots.some((s) => s.name === n)).toBe(true);
  });

  it('the camera: 6.5 m behind, 3.6 m up, 18 m ahead; one full turn per scene', () => {
    const s = spots.find((x) => x.name === 'village')!;
    const c0 = benchCamera(s, 0, (x, z) => g.heightAt(x, z));
    const gy = g.heightAt(s.px, s.pz);
    expect(Math.hypot(c0.eye[0] - s.px, c0.eye[2] - s.pz)).toBeCloseTo(6.5, 6);
    expect(c0.eye[1]).toBeCloseTo(gy + 3.6, 6);
    expect(Math.hypot(c0.at[0] - s.px, c0.at[2] - s.pz)).toBeCloseTo(18, 6);
    const c1 = benchCamera(s, 1, (x, z) => g.heightAt(x, z));
    expect(c1.eye[0]).toBeCloseTo(c0.eye[0], 6); // a full turn comes back
    const ch = benchCamera(s, 0.5, (x, z) => g.heightAt(x, z));
    expect(ch.heading - c0.heading).toBeCloseTo(Math.PI, 6);
  });

  it('frameStats gives the pinned answers (godot/tests/test_bench_stats.gd checks bench.gd against the same file)', () => {
    const fx = JSON.parse(readFileSync('godot/tests/wd-frame-stats.json', 'utf8'));
    expect(fx.cases.length).toBeGreaterThan(4);
    for (const c of fx.cases) expect(frameStats(c.ms)).toEqual(c.expect);
    // 1 % low is 1000 / p99; a hitch is > 33.4 ms
    const s = frameStats([...Array(99).fill(16), 50]);
    expect(s.low1Fps).toBe(20);
    expect(s.slow33).toBe(1);
  });

  it('a matched row has the header columns', () => {
    const row = matchedRow({ device: 'd', runtime: 'web Safari', backend: 'WebGL2', build: 'b', quality: 'high', scene: 'camp', secs: 120, res: '2868x1320', stats: frameStats([16, 17]), draws: 1, tris: 2, texMB: 3, memMB: '', thermal: 'n/a', note: '' });
    expect(cols(row)).toBe(cols(MATCHED_HEADER));
    const gd = readFileSync('godot/scripts/bench.gd', 'utf8');
    expect(gd).toContain(`const HEADER := "${MATCHED_HEADER}"`); // the Godot rows use the same header
  });
});
