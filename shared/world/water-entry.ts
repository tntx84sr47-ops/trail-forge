/**
 * WORLD W66 (S-e40530f, S-1c18232): where something has just entered the water, for the ripple rings
 * (client/src/render/world2/croc-ripple.ts):
 *  - the hero starts swimming (jumping off the diving stone, wading into deep water);
 *  - a log starts to float (pushed or felled into a river / the lake).
 * Edge-triggered: one spot per entry. The first look at a world only primes (nothing already swimming / floating rings).
 * Pure; no RNG; viewer-local (not saved, no server).
 */
export interface EntryPlayer {
  position: { x: number; z: number };
  swimming?: boolean;
}
export interface EntryLog {
  id: string;
  x: number;
  z: number;
  phase: string;
}
export interface WaterEntry {
  kind: 'swim' | 'log';
  x: number;
  z: number;
}

export class WaterEntryWatch {
  private swam: boolean | null = null;
  private logs = new Map<string, string>();
  private primed = false;

  update(player: EntryPlayer, logs: readonly EntryLog[] | undefined): WaterEntry[] {
    const out: WaterEntry[] = [];
    const sw = !!player.swimming;
    if (this.swam === false && sw) out.push({ kind: 'swim', x: player.position.x, z: player.position.z });
    this.swam = sw;
    const seen = new Set<string>();
    for (const l of logs ?? []) {
      seen.add(l.id);
      const prev = this.logs.get(l.id);
      if (this.primed && prev !== 'float' && l.phase === 'float') out.push({ kind: 'log', x: l.x, z: l.z });
      this.logs.set(l.id, l.phase);
    }
    for (const id of this.logs.keys()) if (!seen.has(id)) this.logs.delete(id);
    this.primed = true;
    return out;
  }
}
