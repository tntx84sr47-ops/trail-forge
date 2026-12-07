/**
 * LEAD: stable villager budget. The village stage hid and re-showed villagers whenever the once-a-second draw-call reading moved
 * (turn the camera, a tree comes into view, one villager pops out of the crowd). The owner saw villagers "appear and disappear".
 * This holds the shown count steady: it only goes DOWN after the pressure has lasted `downSec`, only goes UP after the room has
 * lasted `upSec`, and the farthest villagers are the ones to go. Pure (no three), unit-tested.
 */
export class StableBudget {
  held = -1;
  private upT = 0;
  private downT = 0;
  private readonly downSec: number;
  private readonly upSec: number;
  constructor(downSec = 4, upSec = 2.5) {
    this.downSec = downSec;
    this.upSec = upSec;
  }
  /** `target` = what the draw-call maths allows right now. Returns the count to actually show. */
  step(target: number, dt: number): number {
    if (this.held < 0) {
      this.held = target;
      return this.held;
    }
    if (target < this.held) {
      this.upT = 0;
      this.downT += dt;
      if (this.downT >= this.downSec) {
        this.held = target;
        this.downT = 0;
      }
    } else if (target > this.held) {
      this.downT = 0;
      this.upT += dt;
      if (this.upT >= this.upSec) {
        this.held = Math.min(target, this.held + 1); // one at a time
        this.upT = 0;
      }
    } else {
      this.upT = 0;
      this.downT = 0;
    }
    return this.held;
  }
  reset(): void {
    this.held = -1;
    this.upT = 0;
    this.downT = 0;
  }
}

/** Indices of `items` to keep: the nearest `keep` to (px,pz). Stable for equal distances (by index). */
export function nearestKeep(items: { x: number; z: number }[], px: number, pz: number, keep: number): Set<number> {
  const order = items
    .map((p, i) => ({ i, d: (p.x - px) ** 2 + (p.z - pz) ** 2 }))
    .sort((a, b) => a.d - b.d || a.i - b.i);
  return new Set(order.slice(0, Math.max(0, keep)).map((o) => o.i));
}
