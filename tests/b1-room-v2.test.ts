/* T-36 W7/W9 hooks in room-sim (COMBAT owns the file): a room can be built as world v2, and v2 rooms send frames with
   WORLD's interest policy. Phones that apply every frame hold exactly what the server believes they hold. */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { applyWire } from '../server/world/wire.ts';
import { hashJson } from '../shared/multi.ts';
import type { Json } from '../shared/index.ts';

const IDS = ['ann', 'kid', 'max'] as const;
function room(worldV?: 1 | 2) {
  const r = new RoomSim({ seed: 11, worldV });
  IDS.forEach((id, i) => expect(r.join(id, { profile: i === 1 ? 'child' : 'adult', char: i === 1 ? 'jacqueline' : 'hero' })).toBe(true));
  return r;
}
function play(r: RoomSim, seconds: number) {
  const reps: Record<string, Json> = {};
  for (const id of IDS) reps[id] = r.addViewer(id).state;
  let bytes = 0;
  for (let k = 0; k < seconds * 4; k++) {
    IDS.forEach((id, i) => r.command(id, { type: 'move', x: Math.sin(k * 0.3 + i * 2), z: Math.cos(k * 0.3 + i * 2) }));
    r.advance(0.25);
    r.takeEvents();
    for (const id of IDS) {
      const w = r.frame(id);
      if (!w) continue;
      bytes += JSON.stringify(w).length;
      reps[id] = applyWire(reps[id]!, w);
      if (k % 8 === 7) expect(hashJson(reps[id]!), `${id} frame ${k}`).toBe(r.viewerHash(id));
    }
  }
  return bytes;
}

describe('T-36 W7/W9: room-sim hooks', () => {
  it('worldV: absent = v1 (old rooms unchanged), 2 = a v2 world; the record log keeps it', () => {
    expect(new RoomSim({ seed: 3 }).game.state.worldV ?? 1).toBe(1);
    const v2 = new RoomSim({ seed: 3, worldV: 2, record: true });
    expect(v2.game.state.worldV).toBe(2);
    expect((v2 as unknown as { log: { opts: { worldV?: number } } }).log.opts.worldV).toBe(2);
  });

  it('a v2 room runs on the interest policy and every phone stays exact (hash of what it holds = server baseline)', () => {
    const b2 = play(room(2), 30);
    const b1 = play(room(1), 30);
    console.log('W9 hook: frame bytes 30 s, 3 players — v1 AOI', b1, '| v2 interest', b2);
    expect(b2).toBeGreaterThan(0);
  });
});
