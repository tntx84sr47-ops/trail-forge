/**
 * S-90dc1cf — a kept aim (blowpipe / net / crossbow keep it through a shot, S-02d72e3) is let go after AIM_IDLE_S
 * seconds with nothing happening: no look movement, no shot, Fire not held. The shoulder camera and the per-frame aim
 * arc then stop (battery), the same as letting go of Aim. Pure: sling-charge.ts feeds it each frame and sends
 * `aim off` when it says so.
 */
export const AIM_IDLE_S = 20;
const LOOK_EPS = 0.004; // rad: a still thumb, not a slow pan
export const aimIdleStats = { released: 0 };

export class AimIdle {
  private idle = 0;
  private yaw = NaN;
  private pitch = NaN;
  private shots = -1;
  private last = NaN;

  /** Every frame; `now` = wall-clock seconds (battery is real time, not game time). Returns true once to let go. */
  tick(aiming: boolean, yaw: number, pitch: number, shots: number, fireHeld: boolean, panel: boolean, now: number): boolean {
    const dt = Number.isFinite(this.last) ? Math.max(0, Math.min(1, now - this.last)) : 0;
    this.last = now;
    const moved = Math.abs(yaw - this.yaw) > LOOK_EPS || Math.abs(pitch - this.pitch) > LOOK_EPS;
    const shot = this.shots >= 0 && shots !== this.shots;
    this.yaw = yaw;
    this.pitch = pitch;
    this.shots = shots;
    if (!aiming || moved || shot || fireHeld || panel) {
      this.idle = 0;
      return false;
    }
    this.idle += dt;
    if (this.idle < AIM_IDLE_S) return false;
    this.idle = 0;
    aimIdleStats.released++;
    return true;
  }
}
