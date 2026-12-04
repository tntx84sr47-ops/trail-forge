/* B1 K2 — determinism, replay and the desync detector.
   10 scripted fights are recorded on a RoomSim (joins, placements, commands, advance batches) and replayed headless:
   every per-second world hash and the final hash must be identical. An injected non-deterministic call is caught at the
   first checkpoint after it. Combat code never calls Math.random / Date.now (audit A). */
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { RoomSim, HASH_EVERY, type RoomLog } from '../server/world/room-sim.ts';
import { scriptedFight, BOSS_SEEN } from './b1-fights.ts';

describe('B1 K2: replay of recorded fights is bit-identical', () => {
  const logs = Array.from({ length: 10 }, (_, i) => scriptedFight(i));

  it.each(logs.map((l, i) => [i, l] as const))('fight %i: every per-second hash and the final hash match', (i, log) => {
    const out = RoomSim.replay(log);
    expect(out.checked).toBeGreaterThanOrEqual(39); // ~one checkpoint per simulated second
    expect(out.firstBad).toBe(null);
    const last = Math.max(...Object.keys(log.hashes).map(Number));
    expect(log.hashes[last]).toBeTruthy();
    expect(out.ok).toBe(true);
    void i;
  });

  it('the fights really fight: a boss spawned in each, and Hardcore strikes landed', () => {
    for (let i = 0; i < 10; i++) {
      const strikes = logs[i]!.entries.filter((e) => e.k === 'cmd' && e.cmd.type === 'strike').length;
      expect(strikes > 0).toBe(i % 2 === 1);
    }
    for (let i = 0; i < 10; i++) expect(BOSS_SEEN[i], `fight ${i}`).toBeGreaterThanOrEqual(1);
  });

  it('a log survives JSON (what scripts/replay-combat.mjs stores and reads)', () => {
    const log = JSON.parse(JSON.stringify(logs[3])) as RoomLog;
    expect(RoomSim.replay(log).ok).toBe(true);
  });
});

describe('B1 K2: the detector catches non-determinism', () => {
  it('an injected Math.random nudge on a mob is caught at the first checkpoint after it', () => {
    const log = scriptedFight(2, 30);
    let n = 0;
    const out = RoomSim.replay(log, (sim) => {
      n++;
      const m = sim.game.state.combat?.mobs?.[0] ?? sim.game.state.combat?.bosses?.[0];
      if (n === 30 && m) m.x += Math.random() * 0.5 + 0.01; // the kind of bug the detector exists for
    });
    expect(out.ok).toBe(false);
    expect(out.firstBad).not.toBe(null);
    // Caught within one checkpoint (20 ticks = 1 s) of the 30th batch (5 ticks each).
    expect(out.firstBad!).toBeLessThanOrEqual(30 * 5 + HASH_EVERY);
  });

  it('a changed entry in the log (a member placed 1.5 m off) is caught too', () => {
    const log = scriptedFight(1, 20);
    const bad = JSON.parse(JSON.stringify(log)) as RoomLog;
    const idx = bad.entries.findIndex((e) => e.k === 'place');
    (bad.entries[idx] as { x: number }).x += 1.5;
    expect(RoomSim.replay(bad).ok).toBe(false);
  });

  it('desync probe: tick, the viewer hash and the last 20 commands', () => {
    const r = new RoomSim({ seed: 5 });
    r.join('ann', { profile: 'adult', char: 'hero' });
    r.addViewer('ann');
    for (let k = 0; k < 30; k++) r.command('ann', { type: 'move', x: 1, z: 0 });
    r.advance(0.25);
    r.frame('ann');
    const p = r.probe('ann');
    expect(p.tick).toBe(r.game.state.tickNo);
    expect(p.hash).toBe(r.viewerHash('ann'));
    expect(p.cmds).toHaveLength(20);
  });
});

describe('B1 audit A: no clocks or Math.random in combat code', () => {
  it('shared/combat/** has no Math.random / Date.now / performance.now', () => {
    const dir = join(__dirname, '..', 'shared', 'combat');
    for (const f of readdirSync(dir).filter((x) => x.endsWith('.ts'))) {
      const src = readFileSync(join(dir, f), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
      expect(src, f).not.toMatch(/Math\.random|Date\.now|performance\.now/);
    }
  });
});
