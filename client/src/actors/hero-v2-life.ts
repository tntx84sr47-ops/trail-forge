/** H13: presentation-only idle signals. No bones, morph names, clocks or gameplay writes. */
export interface LifeInput {
  dt: number;
  idle: boolean; // owner must clear during locomotion, action, mount, pause or rebuild
  fatigue?: number; // normalized, read-only
  attentionYaw?: number; // radians, owner-approved target in head-local frame
  attentionPitch?: number;
  speech?: number; // normalized amplitude from existing speech owner, never inferred
}
export interface LifeState {
  seed: number; idlePhase: number; phase: number; age: number; untilBlink: number; blinkAge: number;
  yaw: number; pitch: number; speech: number;
}
export interface LifeSignals {
  breath: number; idleShift: number; yaw: number; pitch: number; blink: number; speech: number;
}
const TAU = Math.PI * 2;
const clamp = (v: number | undefined, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v !== undefined && Number.isFinite(v) ? v : 0));
const smooth = (x: number) => x * x * (3 - 2 * x);
const random = (seed: number) => (Math.imul(seed, 1664525) + 1013904223) >>> 0;
const interval = (seed: number) => 2.4 + 3.8 * (seed / 4294967296);
export function createLifeState(identitySeed: number): LifeState {
  const seed = random(identitySeed >>> 0);
  return { seed, idlePhase: TAU * (random(seed) / 4294967296), phase: 0, age: 0, untilBlink: interval(seed), blinkAge: -1, yaw: 0, pitch: 0, speech: 0 };
}
export function neutralLife(): LifeSignals {
  return { breath: 0, idleShift: 0, yaw: 0, pitch: 0, blink: 0, speech: 0 };
}
/** Call once per rendered pose after owner state resolves. dt > 100 ms is deliberately discarded, not replayed. */
export function stepLife(s: LifeState, input: LifeInput): LifeSignals {
  if (!input.idle) {
    // Immediate neutral output on ownership change; never leave an idle offset on an action pose.
    s.phase = s.age = s.yaw = s.pitch = s.speech = 0;
    s.blinkAge = -1;
    s.untilBlink = interval(s.seed);
    return neutralLife();
  }
  const dt = clamp(input.dt, 0, .1);
  const fatigue = clamp(input.fatigue, 0, 1);
  s.age = Math.min(1e6, s.age + dt);
  s.phase = (s.phase + dt * TAU * (.21 + .12 * fatigue)) % TAU;
  if (s.age === 0) return neutralLife();
  const fade = smooth(Math.min(1, s.age / .65));
  const approach = 1 - Math.exp(-dt * 4);
  s.yaw += (clamp(input.attentionYaw, -.14, .14) - s.yaw) * approach;
  s.pitch += (clamp(input.attentionPitch, -.08, .08) - s.pitch) * approach;
  const target = clamp(input.speech, 0, 1);
  s.speech += (target - s.speech) * (1 - Math.exp(-dt * (target > s.speech ? 18 : 12)));
  s.untilBlink -= dt;
  if (s.blinkAge < 0 && s.untilBlink <= 0) {
    s.blinkAge = -s.untilBlink;
    s.seed = random(s.seed);
    s.untilBlink += interval(s.seed);
  } else if (s.blinkAge >= 0) s.blinkAge += dt;
  let blink = 0;
  if (s.blinkAge >= .18) s.blinkAge = -1;
  if (s.blinkAge >= 0) {
    blink = s.blinkAge < .07 ? smooth(s.blinkAge / .07) : 1 - smooth((s.blinkAge - .07) / .11);
  }
  return {
    breath: Math.sin(s.phase) * (.65 + .35 * fatigue) * fade,
    idleShift: Math.sin(s.age * .43 + s.idlePhase) * fade,
    yaw: s.yaw * fade, pitch: s.pitch * fade, blink, speech: s.speech * fade,
  };
}

/** LEAD/H10 supplies the actual approved targets. Capture must be read-only;
 * returned restore must restore the complete affected pose, not subtract deltas.
 * Apply must not touch anything outside that captured pose (including sockets/root/feet).
 * Missing or unapproved morphs are omitted by the port; no guessed names here.
 */
export interface LifePosePort {
  capture(): () => void;
  apply(signals: Readonly<LifeSignals>): void;
}

/** One layer per mounted model. The integration owner calls beforePose before any
 * owner pose write, afterPose after the owner pose, and dispose before release.
 * Other additive layers must restore in reverse application order.
 */
export class LifeFrameLayer {
  private readonly state: LifeState;
  private restore: (() => void) | undefined;
  private prepared = false;
  private disposed = false;
  private readonly port: LifePosePort;
  constructor(seed: number, port: LifePosePort) {
    this.port = port;
    this.state = createLifeState(seed);
  }
  private clear(): void {
    if (this.restore) {
      this.restore(); // retain the receipt if restore throws, so release can retry
      this.restore = undefined;
    }
  }
  beforePose(): void {
    if (this.disposed) throw new Error('H13 layer disposed');
    this.clear();
    this.prepared = true;
  }
  afterPose(input: LifeInput): LifeSignals {
    if (this.disposed || !this.prepared) throw new Error('H13 requires beforePose before owner pose');
    this.prepared = false;
    const signals = stepLife(this.state, input);
    if (!input.idle || Object.values(signals).every(x => x === 0)) return signals;
    this.restore = this.port.capture();
    try {
      this.port.apply(signals);
    } catch (error) {
      this.clear();
      throw error;
    }
    return signals;
  }
  dispose(): void {
    this.prepared = false;
    this.clear();
    this.disposed = true;
  }
}
