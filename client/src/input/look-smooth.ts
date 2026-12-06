/**
 * Touch look smoothing. Touch events arrive at an uneven rate (60/120 Hz, bunched or missing against the render
 * frames), so applying each event's delta in whatever frame it lands makes the camera step and twitch. Instead the
 * raw finger movement is buffered and released with a time-based ease (exponential, tau seconds): the total
 * rotation is preserved exactly, only its timing is spread, so it is smooth, linear and predictable (no
 * acceleration curve). A finger that stops leaves a glide of about 3·tau (~0.1 s).
 */
export class LookSmoother {
  private px = 0;
  private py = 0;
  tau: number;
  constructor(tau = 0.035) {
    this.tau = tau;
  }

  add(dx: number, dy: number): void {
    this.px += dx;
    this.py += dy;
  }

  /** Amount to apply this frame (dt seconds). */
  take(dt: number, tau = this.tau): { dx: number; dy: number } {
    const k = dt <= 0 ? 0 : 1 - Math.exp(-dt / Math.max(1e-4, tau));
    let ox = this.px * k;
    let oy = this.py * k;
    if (Math.abs(this.px - ox) < 1e-5) ox = this.px; // flush the tail
    if (Math.abs(this.py - oy) < 1e-5) oy = this.py;
    this.px -= ox;
    this.py -= oy;
    return { dx: ox, dy: oy };
  }

  pending(): { dx: number; dy: number } {
    return { dx: this.px, dy: this.py };
  }

  reset(): void {
    this.px = this.py = 0;
  }
}
