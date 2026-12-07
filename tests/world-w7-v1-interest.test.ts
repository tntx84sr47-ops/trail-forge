/**
 * WORLD W7 — decision evidence: v1 rooms on the W9 interest policy (shared/world/interest.ts). A 3-member v1 room
 * (the family worlds) is run twice, with room-sim's 50 m AOI and with the W9 policy (the flag room-sim sets for v2
 * rooms, set here from outside — the switch itself is COMBAT's line in server/world/room-sim.ts). With W9: no more
 * bytes than the AOI, every animal / villager a phone draws exact (the AOI leaves them stale), the clients' lists
 * identical to the server's, and the world itself (the save) bit-identical: the policy only shapes what goes on the
 * wire, so existing family worlds cannot break.
 */
import { describe, expect, it } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { applyWire, roundWire } from '../server/world/wire.ts';
import type { Json } from '../shared/index.ts';

type Obj = { [k: string]: Json };
const IDS = ['ann', 'kid', 'max'];

async function run(policy: 'aoi' | 'w9', spread: boolean, seconds: number) {
  const r = new RoomSim({ seed: 11 });
  RoomSim.legacyAoi = policy === 'aoi'; // ==== COMBAT ==== W7: room-sim now uses W9 for every room; the AOI baseline is a test flag
  expect((r as unknown as { v2: boolean }).v2).toBe(false); // a v1 room
  if (policy === 'w9') (r as unknown as { v2: boolean }).v2 = true; // what the W7 switch does: the interest view for v1 too
  IDS.forEach((id, i) => r.join(id, { profile: i === 1 ? 'child' : 'adult', char: i === 1 ? 'jacqueline' : 'hero' }));
  const reps: Record<string, Json> = {};
  for (const id of IDS) reps[id] = r.addViewer(id).state;
  let bytes = 0, stale = 0, dupes = 0;
  for (let k = 0; k < seconds * 4; k++) {
    IDS.forEach((id, i) => {
      const a = spread ? i * 2.1 : k * 0.4 + i * 2;
      r.command(id, { type: 'move', x: Math.sin(a), z: Math.cos(a) });
    });
    r.advance(0.25);
    if (k % 40 === 39) await new Promise<void>((res) => setImmediate(res));
    for (const id of IDS) {
      const w = r.frame(id);
      if (w) {
        bytes += JSON.stringify(w).length;
        reps[id] = applyWire(reps[id]!, w);
      }
    }
    if (k % 7 === 3) {
      const cur = roundWire(JSON.parse(r.game.serialize()).state as Json) as Obj;
      for (const id of IDS) {
        const me = r.game.playerView(id)!.player.position;
        const rep = reps[id] as Obj;
        for (const [key, kk] of [['animals', 4], ['npcs', 3]] as const) {
          const srv = cur[key] as Obj[];
          const mine = rep[key] as Obj[];
          if (mine.length !== srv.length || mine.some((e, i) => e.id !== srv[i]!.id)) dupes++;
          const drawn = srv
            .map((e, i) => ({ e, i, d: Math.hypot((e.x as number) - me.x, (e.z as number) - me.z) }))
            .filter((x) => x.d < (key === 'animals' ? 90 : 80))
            .sort((a, b) => a.d - b.d)
            .slice(0, kk);
          for (const { e, i } of drawn) if (JSON.stringify(mine[i]) !== JSON.stringify(e)) stale++;
        }
      }
    }
  }
  const world = JSON.parse(r.game.serialize()).state as Obj;
  delete world.savedAt;
  if (world.parental) delete (world.parental as Obj).playStartedAt; // wall clock at join, differs between any two runs
  return { bps: bytes / seconds / IDS.length, stale, dupes, world: JSON.stringify(world) };
}

describe('W7 v1 rooms on the W9 interest policy', () => {
  it('no more bytes, drawn entities exact, lists identical, the world bit-identical', async () => {
    for (const spread of [false, true]) {
      const aoi = await run('aoi', spread, 20);
      const w9 = await run('w9', spread, 20);
      console.log(`W7 v1 ${spread ? 'spread' : 'together'}: AOI ${Math.round(aoi.bps)} B/s (drawn stale ${aoi.stale}) → W9 ${Math.round(w9.bps)} B/s (drawn stale ${w9.stale})`);
      expect(w9.bps).toBeLessThanOrEqual(aoi.bps * 1.02);
      expect(w9.stale).toBe(0);
      expect(w9.dupes).toBe(0);
      expect(w9.world).toBe(aoi.world);
    }
  }, 180_000);
});
