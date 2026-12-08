import { describe, expect, it } from 'vitest';
import { createHeightContext } from '../shared/terrain.ts';
import { LOG_PHYS, fellTree, stepLogs, type FelledLog } from '../shared/world/logs.ts';
import { logPile } from '../shared/world/logs-game.ts';
import { RIVER_WOOD, RiverWoodNotice, washedUpPiles } from '../shared/world/river-wood-notice.ts';
import type { GroundDrop } from '../shared/types.ts';

/** W49 (S-69068fc): «The river brought wood!» — a washed-up log (W43) noticed near the child. */
const pile = (id: string, x: number, z: number, qty = 3): GroundDrop => ({ id, item: 'wood', qty, x, y: 0, z, fx: x, fy: 0, fz: z, t: 1 });

describe('W49 river-wood notice', () => {
  it('matches a vanished log to a moved pile of the same size; not a picked-up log, not a cap pile, not far away', () => {
    const log = { x: 0, z: 0, qty: 3 };
    expect(washedUpPiles([log], [pile('a', 12, 0)], 10, 0)).toEqual([{ x: 12, z: 0 }]);
    expect(washedUpPiles([log], [pile('a', 0, 0)], 0, 0)).toEqual([]); // cap overflow: the pile lies where the log was
    expect(washedUpPiles([log], [pile('a', 12, 0, 5)], 10, 0)).toEqual([]); // other wood
    expect(washedUpPiles([log], [{ ...pile('a', 12, 0), item: 'stone' }], 10, 0)).toEqual([]);
    expect(washedUpPiles([log], [pile('a', 12, 0)], 12 + RIVER_WOOD.nearR + 1, 0)).toEqual([]); // the child is far
    expect(washedUpPiles([], [pile('a', 12, 0)], 10, 0)).toEqual([]); // a pile with no log gone (a mob drop, a gift)
  });

  it('the watcher primes on the first frame, shows for a few seconds, and counts', () => {
    const n = new RiverWoodNotice();
    const logs = [{ id: 'L', x: 0, z: 0, qty: 3 }] as FelledLog[];
    const old = [pile('old', 12, 0)];
    expect(n.update(logs, old, 10, 0, 0.1)).toBeNull(); // priming: an old pile is never news
    expect(n.update(logs, old, 10, 0, 0.1)).toBeNull();
    expect(n.update([], [...old, pile('new', 15, 1)], 10, 0, 0.1)).toEqual({ x: 15, z: 1 });
    expect(n.count).toBe(1);
    let t = 0.1;
    while (n.update([], [...old, pile('new', 15, 1)], 10, 0, 0.1)) t += 0.1;
    expect(t).toBeGreaterThan(RIVER_WOOD.show - 0.3);
    expect(t).toBeLessThan(RIVER_WOOD.show + 0.3);
    expect(n.count).toBe(1);
  });

  it('end to end on seed 7: a log afloat in the lake washes up near a child on the bank → notice', () => {
    const c = createHeightContext(7, 'moontrail', 2);
    const ang = Math.atan2(c.camp.z - c.lake.z, c.camp.x - c.lake.x);
    const x = c.lake.x + Math.cos(ang) * 50;
    const z = c.lake.z + Math.sin(ang) * 50;
    const logs: FelledLog[] = [];
    const l = fellTree(logs, 'L', { id: 'tL', x, y: c.waterLevel, z }, x - 1, z);
    Object.assign(l, { phase: 'float', tilt: Math.PI / 2, yaw: 0, w: 0, x, z, y: c.waterLevel });
    const drops: GroundDrop[] = [];
    let uid = 0;
    const n = new RiverWoodNotice();
    // the child waits on the shore, ~75 m out toward the camp
    const px = c.lake.x + Math.cos(ang) * 78;
    const pz = c.lake.z + Math.sin(ang) * 78;
    let seen = n.update(logs, drops, px, pz, 0.1); // the child's client already watched the log afloat
    for (let t = 0; t < 20 && !seen; t += 0.1) {
      stepLogs(logs, 0.1, { ctx: c, walkers: [] }, (p) => drops.push(logPile(p, `d${uid++}`)));
      seen = n.update(logs, drops, px, pz, 0.1);
    }
    expect(drops.length).toBe(1);
    expect(seen).toEqual({ x: drops[0]!.x, z: drops[0]!.z });
    expect(LOG_PHYS.maxLogs).toBeGreaterThan(1);
  });
});
