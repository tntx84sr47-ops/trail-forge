/* ==== LIVEOPS ==== S-225f37e: server-side cap on the worlds one player hosts.
   The phone already asks the family to replace a world at 5 (client/src/start/worlds.ts MAX_WORLDS), but that list lives in
   the phone's storage: a cleared browser or a second install with the same player token could make a 6th, 7th... world.
   The hub now counts too. Rules:
   - only persistent worlds hosted by this player count; guest / test rooms (temp) never count and are never capped;
   - the cap only REFUSES a new world (error 'world_cap'); it never deletes, hides or changes a world that exists,
     so a family that already has more (made before this rule) keeps every one of them. */

/** Same number as the phone's MAX_WORLDS (client/src/start/worlds.ts); a test keeps the two equal. */
export const MAX_HOSTED_WORLDS = 5;

export interface CapRoom {
  host: string;
  temp?: boolean;
}

/** Persistent worlds this player hosts. */
export function hostedWorlds(rooms: Record<string, CapRoom>, pid: string): number {
  let n = 0;
  for (const code in rooms) {
    const r = rooms[code]!;
    if (r.host === pid && !r.temp) n++;
  }
  return n;
}

/** Error key for a createRoom that the cap refuses, or null when the world may be made. */
export function worldCapError(rooms: Record<string, CapRoom>, pid: string, temp: boolean, max = MAX_HOSTED_WORLDS): 'world_cap' | null {
  if (temp) return null;
  return hostedWorlds(rooms, pid) >= max ? 'world_cap' : null;
}
