import { describe, expect, it } from 'vitest';
import { createHeightContext } from '../shared/terrain.ts';
import { bridgeDeckAt, riverFlow, waterAt } from '../shared/world/water.ts';
import { fellTree, stepLogs, type FelledLog } from '../shared/world/logs.ts';
import type { River } from '../shared/world/rivers.ts';
import { LOG_RACE, LogRacer, riverPointAt, riverStation, startLogRace } from '../shared/world/log-race.ts';

/** W41 (S-fbf81c2): kids race a floating log to a flag downstream on their bank. */
const SWIM = 1.3;

function setup(seed: number) {
  const c = createHeightContext(seed, 'moontrail', 2);
  const out: { r: River; logs: FelledLog[]; l: FelledLog; kid: { x: number; z: number } }[] = [];
  for (const r of c.world2!.rivers) {
    const sp = r.pts
      .slice(5, -12)
      .find((p) => Math.hypot(p.x - c.lake.x, p.z - c.lake.z) > c.lakeRadius + 60 && !bridgeDeckAt(c, p.x, p.z) && waterAt(c, p.x, p.z, SWIM).depth > 0.6);
    if (!sp) continue;
    const logs: FelledLog[] = [];
    const l = fellTree(logs, 'lgR', { id: 'tR', x: sp.x, y: c.heightAt(sp.x, sp.z), z: sp.z }, sp.x - 1, sp.z);
    const f = riverFlow(r, sp.x, sp.z);
    Object.assign(l, { phase: 'float', tilt: Math.PI / 2, yaw: Math.atan2(f.ux, f.uz), w: 0, x: sp.x, z: sp.z, y: sp.surface });
    // the kid on the right bank, beside the log
    const off = r.width / 2 + 2;
    out.push({ r, logs, l, kid: { x: sp.x + f.uz * off, z: sp.z - f.ux * off } });
  }
  return { c, out };
}

describe('W41 race the log', () => {
  for (const seed of [7, 20260412]) {
    it(`seed ${seed}: a floating log near a kid puts a dry flag ~30 m downstream on the kid's bank`, () => {
      const { c, out } = setup(seed);
      expect(out.length).toBeGreaterThan(0);
      for (const { r, logs, l, kid } of out) {
        const race = startLogRace(logs, c.world2!, kid.x, kid.z)!;
        expect(race).not.toBeNull();
        expect(race.riverId).toBe(r.id);
        const s0 = riverStation(r, l.x, l.z).s;
        expect(race.fs - s0).toBeGreaterThanOrEqual(LOG_RACE.minAhead);
        expect(race.fs - s0).toBeLessThanOrEqual(LOG_RACE.ahead + 0.01);
        // dry flag, on the kid's side
        expect(c.world2!.riverAt(race.fx, race.fz)?.depth ?? 0).toBeLessThanOrEqual(0);
        expect(riverStation(r, race.fx, race.fz).side).toBe(riverStation(r, kid.x, kid.z).side);
        const mid = riverPointAt(r, race.fs);
        expect(Math.hypot(race.fx - mid.x, race.fz - mid.z)).toBeLessThan(r.width / 2 + LOG_RACE.bankOff + 7);
      }
    });
  }

  it('a kid who walks to the flag wins; a kid who waits sees the log arrive first (or it beaches: no race)', () => {
    const { c, out } = setup(7);
    let lost = 0;
    for (const { logs, l, kid } of out) {
      const runner = new LogRacer();
      let v = runner.update(logs, c.world2, kid.x, kid.z, 0.05);
      expect(v.phase).toBe('run');
      const p = { ...kid };
      for (let t = 0; t < 30 && v.phase === 'run'; t += 0.05) {
        stepLogs(logs, 0.05, { ctx: c, walkers: [] });
        const dx = v.fx - p.x;
        const dz = v.fz - p.z;
        const d = Math.hypot(dx, dz);
        p.x += (dx / d) * 3 * 0.05;
        p.z += (dz / d) * 3 * 0.05;
        v = runner.update(logs, c.world2, p.x, p.z, 0.05);
      }
      expect(v.phase).toBe('won');
      expect(runner.won).toBe(1);
      // the cheer stays on screen a moment, then a cooldown: no new race at once
      for (let t = 0; t < LOG_RACE.show + 1; t += 0.5) v = runner.update(logs, c.world2, l.x, l.z, 0.5);
      expect(v.phase).toBe('none');

      // waiting: a fresh log at the same spot, the kid stays put
      const { out: again } = setup(7);
      const w = again.find((o) => o.r.id === out.find((x) => x.l === l)!.r.id)!;
      const waiter = new LogRacer();
      let u = waiter.update(w.logs, c.world2, w.kid.x, w.kid.z, 0.05);
      expect(u.phase).toBe('run');
      for (let t = 0; t < LOG_RACE.maxT && u.phase === 'run'; t += 0.1) {
        stepLogs(w.logs, 0.1, { ctx: c, walkers: [] });
        u = waiter.update(w.logs, c.world2, w.kid.x, w.kid.z, 0.1);
      }
      expect(['lost', 'none']).toContain(u.phase);
      if (u.phase === 'lost') lost++;
    }
    expect(lost).toBeGreaterThan(0);
  });

  it('no race far from a log, on land, or with a log that is not floating', () => {
    const { c, out } = setup(7);
    const { logs, l, kid } = out[0]!;
    expect(startLogRace(logs, c.world2!, kid.x + 40, kid.z + 40)).toBeNull();
    l.phase = 'ground';
    expect(startLogRace(logs, c.world2!, kid.x, kid.z)).toBeNull();
    expect(startLogRace(undefined, c.world2!, kid.x, kid.z)).toBeNull();
    expect(new LogRacer().update(logs, undefined, kid.x, kid.z, 0.1).phase).toBe('none');
  });
});
