/**
 * T-36 W9 — interest management for room snapshots (what one viewer receives each frame).
 *
 * Pure: room-sim (COMBAT lane) builds the viewer's view of the world from the current wire state `cur` and the
 * baseline `base` the client already holds; the diff of the two goes on the wire. Policy (frames at 4 Hz):
 *  - animals and villagers: the `animalsNear` / `npcsNear` nearest within `visible` metres are live every frame, so
 *    everything a phone draws (lod.ts: at most 4 animals within 70/90 m, 3 villagers within 80 m) is exactly the
 *    server's; the next as many within `visible` refresh every `midEvery` frames (staggered by index; a pose change
 *    inside the deadband is not sent);
 *  - mobs and caravans: live within `near` metres, the visible band every `midEvery` frames;
 *  - everything farther keeps the value its client holds and is refreshed one entity at a time over `farEvery` frames;
 *  - spawns, despawns, reorders (id at an index changed) and mob mode changes go out at once; the nearer of an
 *    entity's old and new place decides its tier, so nothing stalls at a border;
 *  - slow sections (village stock, time of day, wind) go out every `slowEvery` frames;
 *  - everything else (players, bosses, resources, quests, ...) is untouched: always fresh.
 * Measured in a 3-player v2 room (docs/qa/BANDWIDTH-W9.md): 38–44 % fewer bytes than room-sim's 50 m AOI, with the
 * drawn entities exact (the AOI left 27–152 drawn animals stale).
 */
type Json = null | boolean | number | string | Json[] | { [k: string]: Json };
type Obj = { [k: string]: Json };

export interface InterestPolicy {
  /** Gameplay range (interact, capture, fight): fresh every frame, identical to the server. */
  near: number;
  /** What a phone draws of moving things: refreshed every `midEvery` frames (staggered). */
  visible: number;
  midEvery: number;
  /** Beyond `visible`: refreshed one by one over this many frames. */
  farEvery: number;
  slowEvery: number;
  /** In the visible band a pose change smaller than this (m / rad) is not sent (other field changes always are). */
  deadband: number;
  deadbandYaw: number;
  /** Animals: only this many nearest count as near, and twice as many as visible (a phone draws at most 4: lod.ts). */
  animalsNear: number;
  /** Villagers: the same rank rule (a phone draws at most 3 within 80 m). */
  npcsNear: number;
}
/** W9 default at 4 Hz frames: 50 m live, 50–120 m at 2 Hz, beyond 120 m every 40 s; village stock every 5 s. */
export const WORLD_INTEREST: InterestPolicy = { near: 50, visible: 90, midEvery: 2, farEvery: 160, slowEvery: 20, deadband: 0.5, deadbandYaw: 0.3, animalsNear: 8, npcsNear: 6 };

const LISTS = ['animals', 'npcs', 'caravans'] as const;
const SLOW_KEYS = ['villages', 'timeOfDay', 'wind'] as const;

const POSE = new Set(['x', 'y', 'z', 'yaw']);
/** True when e differs from o only by a small move / turn (inside the deadband). */
function onlySmallPose(e: Obj, o: Obj, p: InterestPolicy): boolean {
  for (const k in e) if (!POSE.has(k) && e[k] !== o[k] && JSON.stringify(e[k]) !== JSON.stringify(o[k])) return false;
  for (const k in o) if (!(k in e)) return false;
  const dx = (e.x as number) - (o.x as number);
  const dz = (e.z as number) - (o.z as number);
  const dy = ((e.y as number) ?? 0) - ((o.y as number) ?? 0);
  if (dx * dx + dz * dz + dy * dy > p.deadband * p.deadband) return false;
  let dyaw = Math.abs(((e.yaw as number) ?? 0) - ((o.yaw as number) ?? 0)) % (Math.PI * 2);
  if (dyaw > Math.PI) dyaw = Math.PI * 2 - dyaw;
  return dyaw <= p.deadbandYaw;
}

function keepFar(arr: Obj[], old: Obj[], me: { x: number; z: number }, n: number, p: InterestPolicy, idKey: string, modeKey?: string, rankCap = 0): Obj[] {
  let near2 = p.near * p.near;
  let vis2 = p.visible * p.visible;
  if (rankCap > 0 && arr.length > rankCap) {
    // the rank-th nearest distance shrinks the near / visible circles in a crowd
    const d = arr.map((e) => ((e.x as number) - me.x) ** 2 + ((e.z as number) - me.z) ** 2).sort((a, b) => a - b);
    // the rankCap nearest within `visible` are live (everything a phone draws is exact), the next rankCap at midEvery
    near2 = Math.min(vis2, d[rankCap - 1]!);
    vis2 = Math.min(vis2, d[Math.min(d.length, rankCap * 2) - 1]!);
  }
  return arr.map((e, i) => {
    const o = old[i]!;
    if (o[idKey] !== e[idKey] || (modeKey && o[modeKey] !== e[modeKey])) return e;
    const dx = (e.x as number) - me.x;
    const dz = (e.z as number) - me.z;
    // the nearer of the new and the old place decides: an entity crossing a border never stalls on the near side
    const ox = (o.x as number) - me.x;
    const oz = (o.z as number) - me.z;
    const d2 = Math.min(dx * dx + dz * dz, ox * ox + oz * oz);
    if (d2 <= near2) return e;
    if (d2 <= vis2) return (n + i) % p.midEvery === 0 && !onlySmallPose(e, o, p) ? e : o;
    return (n + i) % p.farEvery === 0 ? e : o;
  });
}

/**
 * The view of the world for a viewer standing at `me`, given the baseline `base` its client holds (null: first frame,
 * everything) and the viewer's frame counter `n`.
 */
export function interestView(cur: Obj, base: Obj | null, me: { x: number; z: number }, n: number, p: InterestPolicy = WORLD_INTEREST): Obj {
  if (!base) return cur;
  const view: Obj = { ...cur };
  for (const key of LISTS) {
    const arr = cur[key] as Obj[] | undefined;
    const old = base[key] as Obj[] | undefined;
    if (!arr || !old || old.length !== arr.length) continue;
    view[key] = keepFar(arr, old, me, n, p, 'id', undefined, key === 'animals' ? p.animalsNear : key === 'npcs' ? p.npcsNear : 0);
  }
  if (n % p.slowEvery !== 0) for (const key of SLOW_KEYS) if (key in base) view[key] = base[key]!;
  const cb = cur.combat as Obj | undefined;
  const ob = base.combat as Obj | undefined;
  if (cb && ob && Array.isArray(cb.mobs) && Array.isArray(ob.mobs) && cb.mobs.length === ob.mobs.length) {
    view.combat = { ...cb, mobs: keepFar(cb.mobs as Obj[], ob.mobs as Obj[], me, n, p, 'uid', 'mode') };
  }
  return view;
}
