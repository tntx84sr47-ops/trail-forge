/**
 * S-8925503 — the crossbow's 2.6 s spanning reload on the Fire ring in the bow-draw style (fire-ring.ts): while the
 * string is being spanned again the ring fills in a cool steel colour (not the generic amber «wait» of other tools),
 * and on the moment it catches the ring flashes warm white for FLASH_S — the same «ready» colour as a steady full draw.
 * Pure: the caller passes the reload fraction (shared/combat/ranged.ts rangedGate) and a wall clock in seconds.
 */
export const SPAN_COLOR = '#9fc6e0';
export const SPAN_READY = '#fff8ec'; // = fire-ring SPIN_PERFECT
export const FLASH_S = 0.45;

/**
 * S-29dc472 — when the string catches, a quiet latch click from the existing sound bank (no new sound): the short metal
 * hit, quiet and a little higher, like the nut snapping shut. Only the shooter hears it (it is their own crossbow).
 */
export const LATCH_SOUND = 'hit-metal';
export const LATCH_GAIN = 0.22;
export const LATCH_PITCH = 1.35;

/** `clicks`: latch clicks asked for; `heard`: the audio engine played them (false while sound is off / locked). */
export const spanStats = { f: -1, flashes: 0, readies: 0, clicks: 0, heard: 0 };

export interface SpanArc { f: number; color: string }

export class CrossbowSpan {
  private was = 1;
  private flashUntil = -Infinity;
  private ready = false;

  /**
   * Once per frame. `xbow`: the held tool is the crossbow. Returns the arc to draw (null = nothing of the crossbow's).
   * After it, `takeReady()` is true once on the frame the string caught (S-29dc472 plays a click on it).
   */
  tick(xbow: boolean, reload: number, now: number): SpanArc | null {
    if (!xbow) {
      this.was = 1;
      this.flashUntil = -Infinity;
      spanStats.f = -1;
      return null;
    }
    if (reload >= 1 && this.was < 1) {
      this.flashUntil = now + FLASH_S;
      this.ready = true;
      spanStats.flashes++;
    }
    this.was = reload;
    let arc: SpanArc | null = null;
    if (reload < 1) arc = { f: Math.max(0.02, reload), color: SPAN_COLOR };
    else if (now < this.flashUntil) arc = { f: 1, color: SPAN_READY };
    spanStats.f = arc ? arc.f : -1;
    return arc;
  }

  /** True once after the string caught (then false until the next spanning ends). */
  takeReady(): boolean {
    const r = this.ready;
    this.ready = false;
    if (r) spanStats.readies++;
    return r;
  }
}
