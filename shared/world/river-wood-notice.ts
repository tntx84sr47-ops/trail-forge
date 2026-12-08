/**
 * WORLD W49 (S-69068fc): notice when the river/lake washes a log up as a wood pile near a child (W43 `stepLogs`), so
 * the client can say «Река принесла дрова! / The river brought wood!». Pure and client-side: it watches the state and
 * matches a log that vanished from `state.logs` with a new wood pile of the same size that appeared a little away
 * from it (washed to the bank). A picked-up log leaves no pile; a cap-overflow pile lies right where the log was.
 */
import type { GroundDrop } from '../types.ts';
import type { FelledLog } from './logs.ts';

export const RIVER_WOOD = {
  /** The pile must land within this of the child, m. */
  nearR: 30,
  /** A washed-up pile moved at least this far from the log (cap overflow: 0), m. */
  minMove: 0.5,
  /** …and at most this far (the nearest bank). */
  maxMove: 40,
  /** How long the notice stays, s. */
  show: 4,
} as const;

export interface RiverWoodSpot {
  x: number;
  z: number;
}

/** Wood piles in `fresh` that a vanished log washed up as (same qty, moved minMove..maxMove), within nearR of (px, pz). */
export function washedUpPiles(
  vanished: readonly Pick<FelledLog, 'x' | 'z' | 'qty'>[],
  fresh: readonly GroundDrop[],
  px: number,
  pz: number,
): RiverWoodSpot[] {
  const out: RiverWoodSpot[] = [];
  const left = [...vanished];
  for (const d of fresh) {
    if (d.item !== 'wood') continue;
    const i = left.findIndex((l) => {
      const m = Math.hypot(d.x - l.x, d.z - l.z);
      return l.qty === d.qty && m >= RIVER_WOOD.minMove && m <= RIVER_WOOD.maxMove;
    });
    if (i < 0) continue;
    left.splice(i, 1);
    if (Math.hypot(d.x - px, d.z - pz) <= RIVER_WOOD.nearR) out.push({ x: d.x, z: d.z });
  }
  return out;
}

/** Frame-to-frame watcher: `update` returns the landing spot while the notice shows, else null. */
export class RiverWoodNotice {
  private logs = new Map<string, Pick<FelledLog, 'x' | 'z' | 'qty'>>();
  private drops = new Set<string>();
  private primed = false;
  private timer = 0;
  private spot: RiverWoodSpot | null = null;
  /** How many times wood washed up near the child (QA). */
  count = 0;

  update(logs: readonly FelledLog[] | undefined, drops: readonly GroundDrop[] | undefined, px: number, pz: number, dt: number): RiverWoodSpot | null {
    const now = new Map<string, Pick<FelledLog, 'x' | 'z' | 'qty'>>();
    for (const l of logs ?? []) now.set(l.id, { x: l.x, z: l.z, qty: l.qty });
    const fresh = (drops ?? []).filter((d) => !this.drops.has(d.id));
    if (this.primed && fresh.length) {
      const vanished = [...this.logs].filter(([id]) => !now.has(id)).map(([, l]) => l);
      const hit = vanished.length ? washedUpPiles(vanished, fresh, px, pz) : [];
      if (hit.length) {
        this.spot = hit[0]!;
        this.timer = RIVER_WOOD.show;
        this.count++;
      }
    }
    this.primed = true;
    this.logs = now;
    this.drops = new Set((drops ?? []).map((d) => d.id));
    if (this.timer > 0) this.timer = Math.max(0, this.timer - dt);
    if (this.timer <= 0) this.spot = null;
    return this.spot;
  }

  /** Forget everything (child mode off): the next frame only primes. */
  reset(): void {
    this.primed = false;
    this.timer = 0;
    this.spot = null;
  }
}
