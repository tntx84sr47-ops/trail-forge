/**
 * B1 stage 2b C2 — wild mobs from spawn zones (day and night tables in data/mobs.json `zones`, positions from the
 * spawn provider). Every 10 s, for each online member standing in a zone: if fewer than ZONE_CAP mobs of that zone
 * are around them, one group appears 22–35 m away, never in light and never in a safe zone. Zone mobs that nobody
 * is near (90 m) leave quietly, giving back what they carry. Seeded RNG only (deterministic on server and client).
 */
import type { GameState } from '../types.ts';
import mobsJson from '../../data/mobs.json';
import worldMap from '../../data/world-map.json';
import { createRng } from '../rng.ts';
import { spawnProvider } from './spawn-provider.ts';
import { MAX_MOBS, MOB_DEFS, ensureCombat, lightAt, spawnMob, type CombatEnv, type MobState, type Pl } from './mobs.ts';
import { tagPack } from './ecology.ts';
import { wildSpawnId } from './grounded.ts';
import { TACTICS } from './tactics.ts';

export const ZONE_EVERY = 10;
export const ZONE_CAP = 4;
export const ZONE_DESPAWN_R = 90;
type Table = [string, number][];
const TABLES: Record<string, { day: Table; night: Table }> = Object.fromEntries(
  ((mobsJson as unknown as { zones?: { zone: string; day: Table; night: Table }[] }).zones ?? []).map((z) => [z.zone, { day: z.day, night: z.night }]),
);
const SAFE = ((worldMap as unknown as { safeZones?: { x: number; z: number; radius: number }[] }).safeZones ?? []).map((s) => ({ x: s.x, z: s.z, r: s.radius }));

function pick(t: Table, r: number): string | null {
  const total = t.reduce((a, [, w]) => a + w, 0);
  let x = r * total;
  for (const [id, w] of t) {
    if ((x -= w) < 0) return id;
  }
  return t.length ? t[t.length - 1]![0] : null;
}

export function tickZones(state: GameState, dt: number, env: CombatEnv, players: readonly Pl[]): void {
  const c = ensureCombat(state) as ReturnType<typeof ensureCombat> & { zoneT?: number };
  // Leave when nobody is near.
  for (let i = c.mobs.length - 1; i >= 0; i--) {
    const m = c.mobs[i]!;
    if (!m.zone || m.mode === 'calmed' || m.mode === 'dissolve') continue;
    if (players.some((p) => Math.hypot(p.pos.x - m.x, p.pos.z - m.z) < ZONE_DESPAWN_R)) continue;
    TACTICS[MOB_DEFS[m.id]?.role ?? '']?.onEnd?.(state, m, env);
    c.mobs.splice(i, 1);
    // 'leave', not 'gone': walking away must not count as calming it for quests (calm:<mob>).
    env.events.push({ type: 'mob', name: 'leave', uid: m.uid, mob: m.id, x: m.x, z: m.z, yaw: m.yaw });
  }
  c.zoneT = (c.zoneT ?? 0) + dt;
  if (c.zoneT < ZONE_EVERY) return;
  c.zoneT = 0;
  const zones = spawnProvider().zones(state);
  if (!zones.length || !players.length) return;
  const night = state.timeOfDay < 0.22 || state.timeOfDay > 0.78;
  const rng = createRng(0);
  rng.setState(c.rng);
  for (const p of players) {
    const z = zones.find((q) => Math.hypot(p.pos.x - q.x, p.pos.z - q.z) <= q.radius);
    const table = z && TABLES[z.id]?.[night ? 'night' : 'day'];
    if (!z || !table?.length) continue;
    const around = c.mobs.filter((m) => m.zone === z.id && Math.hypot(m.x - p.pos.x, m.z - p.pos.z) < 45).length;
    if (around >= ZONE_CAP || c.mobs.length >= MAX_MOBS) continue;
    const id0 = pick(table, rng.next());
    const id = id0 && wildSpawnId(state, id0); // CQ2b grounded swap (off by default)
    const def = id ? MOB_DEFS[id] : undefined;
    if (!def) continue;
    for (let tries = 0; tries < 5; tries++) {
      const a = rng.next() * Math.PI * 2;
      const r = 22 + rng.next() * 13;
      const x = p.pos.x + Math.cos(a) * r;
      const zz = p.pos.z + Math.sin(a) * r;
      if (SAFE.some((s) => Math.hypot(s.x - x, s.z - zz) < s.r) || lightAt(state, x, zz, undefined, false) > 0.05) continue;
      const n = Math.min(ZONE_CAP - around, def.pack[0] + Math.floor(rng.next() * (def.pack[1] - def.pack[0] + 1)));
      const group: MobState[] = [];
      for (let k = 0; k < n && c.mobs.length < MAX_MOBS; k++) {
        const m = spawnMob(state, def.id, x + (rng.next() - 0.5) * 3, zz + (rng.next() - 0.5) * 3, env);
        if (m) {
          m.zone = z.id;
          group.push(m);
        }
      }
      tagPack(group); // K8: a group is one pack
      break;
    }
  }
  c.rng = rng.getState();
}
