/* B1 K2 — scripted fights for replay tests and scripts/replay-combat.mjs: members walk into an arena and fight its
   boss through real RoomSim calls (join, place, move/look/strike/crouch commands, advance), recorded as a RoomLog. */
import { RoomSim, type RoomLog } from '../server/world/room-sim.ts';
import { ARENAS } from '../shared/combat/arenas.ts';

/** Bosses seen during each recorded fight (index → max bosses alive). */
export const BOSS_SEEN: Record<number, number> = {};
const FIGHT_ARENAS = ['boss_tinnik', 'boss_breakwood', 'boss_thorn_queen', 'boss_captain_soot', 'boss_white_elk'];

/** One scripted fight: members walk into an arena and fight the boss for `sec` seconds; deterministic per index. */
export function scriptedFight(i: number, sec = 40): RoomLog {
  const hardcore = i % 2 === 1;
  const r = new RoomSim({ seed: 100 + i, hardcore, record: true });
  const ids = i % 3 === 0 ? ['ann', 'kid', 'max'] : ['ann', 'kid'];
  ids.forEach((id, k) => r.join(id, { profile: hardcore || k !== 1 ? 'adult' : 'child', char: k === 1 && !hardcore ? 'jacqueline' : 'hero' }));
  const a = ARENAS.find((x) => x.id === FIGHT_ARENAS[i % FIGHT_ARENAS.length])!;
  ids.forEach((id, k) => r.place(id, a.x - 9 + k * 2, a.z + k * 1.5, Math.PI / 2));
  for (let s = 0; s < sec * 4; s++) {
    const b = r.game.state.combat?.bosses?.[0];
    BOSS_SEEN[i] = Math.max(BOSS_SEEN[i] ?? 0, r.game.state.combat?.bosses?.length ?? 0);
    ids.forEach((id, k) => {
      if (!r.isOnline(id)) return;
      const me = r.game.playerView(id)!.player.position;
      const tx = b ? b.x : a.x;
      const tz = b ? b.z : a.z;
      const d = Math.hypot(tx - me.x, tz - me.z) || 1;
      const yaw = Math.atan2(tx - me.x, tz - me.z);
      // Close in to ~2 m, circle a little, strike in Hardcore, crouch near calm bosses in Family.
      const step = d > 2.2 ? 1 : 0;
      const side = Math.sin(s * 0.3 + k) * 0.4;
      r.command(id, { type: 'move', x: ((tx - me.x) / d) * step + side * Math.cos(yaw), z: ((tz - me.z) / d) * step - side * Math.sin(yaw) });
      r.command(id, { type: 'look', yaw, pitch: -0.1 });
      if (hardcore && s % 3 === k % 3) r.command(id, { type: 'strike' });
      if (!hardcore && s % 20 === 10) r.command(id, { type: 'crouch', on: s % 40 === 10 } as never);
    });
    // One member drops for a while and comes back (offline invulnerability + reconnect inside the replay).
    if (s === sec * 2 && ids.length > 2) r.leave('max');
    if (s === sec * 3 && ids.length > 2) r.join('max', { profile: 'adult', char: 'hero' });
    r.advance(0.25);
  }
  return r.log!;
}

