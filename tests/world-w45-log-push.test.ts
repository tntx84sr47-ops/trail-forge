import { describe, expect, it } from 'vitest';
import { createHeightContext } from '../shared/terrain.ts';
import { bridgeDeckAt, riverFlow, waterAt } from '../shared/world/water.ts';
import { fellTree, stepLogs, type FelledLog } from '../shared/world/logs.ts';
import { LogRacer, pushHintLog } from '../shared/world/log-race.ts';

/** W45 (S-1eb051b): Dad pushes a log lying on the bank into the river → the kid's race (W41) starts; a hint by such a log. */
function banks(seed: number) {
  const c = createHeightContext(seed, 'moontrail', 2);
  const out = [];
  for (const r of c.world2!.rivers) {
    const sp = r.pts.slice(5, -12).find((p) => Math.hypot(p.x - c.lake.x, p.z - c.lake.z) > c.lakeRadius + 60 && !bridgeDeckAt(c, p.x, p.z) && waterAt(c, p.x, p.z, 1.3).depth > 0.6);
    if (!sp) continue;
    const f = riverFlow(r, sp.x, sp.z);
    const nx = f.uz;
    const nz = -f.ux; // right of the flow
    let off = 0;
    for (; off < 30; off += 0.25) if (waterAt(c, sp.x + nx * off, sp.z + nz * off, 1.3).kind === 'dry') break;
    const bx = sp.x + nx * (off + 1);
    const bz = sp.z + nz * (off + 1);
    const logs: FelledLog[] = [];
    const l = fellTree(logs, 'B', { id: 'tB', x: bx, y: c.heightAt(bx, bz), z: bz }, bx - 1, bz);
    Object.assign(l, { phase: 'rest', tilt: Math.PI / 2, yaw: Math.atan2(f.ux, f.uz), w: 0, x: bx, z: bz, y: c.heightAt(bx, bz) + l.r, vx: 0, vz: 0 });
    out.push({ c, r, f, nx, nz, bx, bz, logs, l });
  }
  return out;
}

describe('W45 push a log into the river and race it', () => {
  it('Dad walking into a bank log pushes it into the water and the kid beside it gets a race at once', () => {
    const all = banks(7);
    expect(all.length).toBeGreaterThan(0);
    let raced = 0;
    for (const { c, f, nx, nz, bx, bz, logs, l } of all) {
      const dad = { position: { x: bx + nx * 2, y: 0, z: bz + nz * 2 }, velocity: { x: -nx * 3, z: -nz * 3 } };
      dad.position.y = c.heightAt(dad.position.x, dad.position.z) + 0.9;
      const kid = { x: bx + nx * 2.5 + f.ux * 1.5, z: bz + nz * 2.5 + f.uz * 1.5 }; // ~2.9 m from the log, on the bank
      const racer = new LogRacer();
      // before the push: the kid is told the idea
      expect(racer.update(logs, c.world2, kid.x, kid.z, 0.05).phase).toBe('hint');
      let started = -1;
      for (let t = 0; t < 8 && started < 0; t += 0.05) {
        if (t < 4) {
          dad.position.x += dad.velocity.x * 0.05;
          dad.position.z += dad.velocity.z * 0.05;
          dad.position.y = c.heightAt(dad.position.x, dad.position.z) + 0.9;
        } else dad.velocity.x = dad.velocity.z = 0;
        stepLogs(logs, 0.05, { ctx: c, walkers: [dad] });
        if (racer.update(logs, c.world2, kid.x, kid.z, 0.05).phase === 'run') started = t;
      }
      expect(started, 'race starts within a few seconds of the push').toBeGreaterThanOrEqual(0);
      expect(started).toBeLessThan(4);
      expect(l.phase).toBe('float');
      raced++;
    }
    expect(raced).toBe(all.length);
  });

  it('the hint needs a lying log right next to the kid and river water right next to the log', () => {
    const [{ c, nx, nz, bx, bz, logs, l }] = banks(7);
    expect(pushHintLog(logs, c.world2!, bx + nx * 2, bz + nz * 2)).toBe(l);
    expect(pushHintLog(logs, c.world2!, bx + nx * 8, bz + nz * 8)).toBeNull(); // too far from the log
    l.x += nx * 12; // carried well inland: no water next to it
    l.z += nz * 12;
    expect(pushHintLog(logs, c.world2!, l.x, l.z)).toBeNull();
    l.phase = 'fall';
    expect(pushHintLog(logs, c.world2!, l.x, l.z)).toBeNull();
  });
});
