/** T-36 W9 — bytes/s per player in a 3-player room: room-sim 50 m AOI vs shared/world/interest.ts (v1 and v2, players together / spread), plus drawn-entity exactness. Run: npx tsx scripts/bandwidth-w9.mts */
import { RoomSim } from '../server/world/room-sim.ts';
import { applyWire, roundWire } from '../server/world/wire.ts';
import { createGame } from '../shared/create-game.ts';
import { interestView } from '../shared/world/interest.ts';
const IDS = ['ann', 'kid', 'max'];
function run(worldV: 1 | 2, policy: 'old' | 'new', spread: boolean, seconds = 120) {
  const r = new RoomSim({ seed: 11 });
  if (worldV === 2) (r as any).game = createGame({ seed: 11, worldV: 2 } as never);
  IDS.forEach((id, i) => r.join(id, { profile: i === 1 ? 'child' : 'adult', char: i === 1 ? 'jacqueline' : 'hero' }));
  if (policy === 'new') (r as any).viewFor = function (this: any, id: string, cur: any, base: any) {
    const v = this.viewers.get(id); const me = this.game.playerView(id)?.player.position ?? { x: 0, z: 0 };
    return interestView(cur, base, me, v ? v.n : 0);
  };
  const reps: Record<string, any> = {}; for (const id of IDS) reps[id] = r.addViewer(id).state;
  let bytes = 0; let bad = 0; const by: Record<string, number> = {};
  for (let k = 0; k < seconds * 4; k++) {
    IDS.forEach((id, i) => { const a = spread ? i * 2.1 : k * 0.4 + i * 2; r.command(id, { type: 'move', x: Math.sin(a), z: Math.cos(a) }); });
    r.advance(0.25);
    for (const id of IDS) { const w = r.frame(id); if (w) { bytes += JSON.stringify(w).length; for (const [path, val] of w.set) { const k2 = path.split('/').slice(0, path.startsWith('combat') ? 2 : 1).join('/'); by[k2] = (by[k2] ?? 0) + path.length + JSON.stringify(val).length + 6; } reps[id] = applyWire(reps[id], w); } }
    if (k % 20 === 9) { // visible animals identical to the server
      const cur = roundWire(JSON.parse(r.game.serialize()).state) as any;
      for (const id of IDS) { const me = r.game.playerView(id)!.player.position;
        for (const [key, k] of [['animals', 8], ['npcs', 4]] as const) { const rep = reps[id][key] as any[]; const list = (cur[key] as any[]).map((a, i) => ({ a, i, d: Math.hypot(a.x - me.x, a.z - me.z) })).filter((x) => x.d < 90).sort((p, q) => p.d - q.d).slice(0, k);
          for (const { a, i } of list) if (JSON.stringify(rep[i]) !== JSON.stringify(a)) bad++; } }
    }
  }
  return { bps: Math.round(bytes / seconds / IDS.length), bad, animals: r.game.state.animals.length, top: Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 7).map(([k3, v3]) => `${k3}:${Math.round(v3 / seconds / IDS.length)}`).join(' ') };
}
for (const v of [1, 2] as const) for (const spread of [false, true]) {
  const a = run(v, 'old', spread), b = run(v, 'new', spread);
  console.log(`v${v} ${spread ? 'spread ' : 'together'} animals ${a.animals}: old ${a.bps} B/s (vis-mismatch ${a.bad}) → new ${b.bps} B/s (vis-mismatch ${b.bad})  ${(100 - (b.bps / a.bps) * 100).toFixed(0)} % less\n   old top: ${a.top}\n   new top: ${b.top}`);
}
