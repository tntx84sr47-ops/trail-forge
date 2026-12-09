/** LEAD perf (owner 2026-12-07: "I want even better quality, not worse"). Dynamic resolution, like consoles do: keep every
 *  High / Ultra feature (shadows, atmosphere, far grass and trees) and move only the render density between `min` and the
 *  tier's own pixel ratio so frames stay inside the phone's budget. Judged on 2 s windows, small steps (0.1), climbs only
 *  when frames are clearly fast, so it never flickers between sizes. Pure: main.ts applies the number it returns.
 *  WD-1b round 3 (owner iPhone, 2026-12-09): the phone runs the High scene at ~63 FPS cold and settles at ~33 FPS fixed-density after about two
 *  minutes (heat); render scale 2 -> 1.5 is worth +8 FPS (25 %), more than every other lever together. The floor went 1.4 -> 1.2 so a hot phone
 *  has headroom (sharpness gives way only when the frame budget is already missed, never on a cold phone). */
export type DynResOpts = { windowMs: number; slowMs: number; fastMs: number; step: number; min: number };
export const DYNRES_DEFAULTS: DynResOpts = { windowMs: 2000, slowMs: 17.5, fastMs: 13.5, step: 0.1, min: 1.2 };

export class DynRes {
  private start = -1;
  private sum = 0;
  private n = 0;
  current: number;
  cap: number;
  private o: DynResOpts;
  constructor(cap: number, o: DynResOpts = DYNRES_DEFAULTS) { this.cap = cap; this.o = o; this.current = cap; }
  /** New tier → its own cap; the density starts at the cap again only if the tier changed upward. */
  setCap(cap: number): void { this.cap = cap; this.current = Math.min(this.current, cap); if (this.current < this.o.min) this.current = Math.min(cap, this.o.min); }
  /** Feed one frame; returns a new pixel ratio when it should change, else null. */
  frame(now: number, ms: number): number | null {
    if (this.start < 0) this.start = now;
    if (ms > 0 && ms < 250) { this.sum += ms; this.n++; }
    if (now - this.start < this.o.windowMs || this.n < 20) return null;
    const mean = this.sum / this.n;
    this.start = now; this.sum = 0; this.n = 0;
    let next = this.current;
    if (mean > this.o.slowMs && this.current > this.o.min + 1e-6) next = Math.max(this.o.min, this.current - this.o.step);
    else if (mean < this.o.fastMs && this.current < this.cap - 1e-6) next = Math.min(this.cap, this.current + this.o.step);
    next = Math.round(next * 100) / 100;
    if (next === this.current) return null;
    this.current = next;
    return next;
  }
}
