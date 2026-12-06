/**
 * PC input — gamepad (Gamepad API, "standard" mapping: Xbox / PlayStation / Switch Pro / most Bluetooth pads).
 * Pure helpers (deadzone, response curve, edge detection) so they can be unit tested; the DOM polling lives in
 * pc-input.ts. Left stick = move, right stick = look, buttons per PAD_BUTTONS in bindings.ts, Start = pause.
 */
import { PAD_BUTTONS, PAD_PAUSE_BUTTON, type ActionId, type PadTable } from './bindings.ts';

export interface PadSnapshot {
  axes: readonly number[];
  buttons: readonly { pressed: boolean; value: number }[];
}

export const STICK_DEADZONE = 0.18;
/** Radians of yaw per second at full right-stick deflection. */
export const LOOK_RATE = 2.6;
/** 1 = linear; above 1 gives fine aim near the centre and fast turns at the edge. */
export const LOOK_CURVE = 1.6;

/** Radial deadzone with the live range rescaled to 0..1, so there is no jump when leaving the deadzone. */
export function stick(x: number, y: number, dz = STICK_DEADZONE): { x: number; y: number } {
  const len = Math.hypot(x, y);
  if (len <= dz || len === 0) return { x: 0, y: 0 };
  const scaled = Math.min(1, (len - dz) / (1 - dz));
  return { x: (x / len) * scaled, y: (y / len) * scaled };
}

/** Right-stick response: sign(v)·|v|^curve per axis after the deadzone. */
export function lookCurve(v: number, curve = LOOK_CURVE): number {
  return Math.sign(v) * Math.pow(Math.abs(v), curve);
}

export interface PadFrame {
  moveX: number;
  moveZ: number;
  /** Yaw / pitch radians for this frame (already × dt). Positive x turns right, positive y looks down (touch convention). */
  lookDx: number;
  lookDy: number;
  /** Actions whose button went down / up since the previous frame. */
  pressed: ActionId[];
  released: ActionId[];
  pausePressed: boolean;
  /** Raw button indices that went down this frame (for menu navigation: D-pad 12..15, A 0, B 1). */
  edges: number[];
  /** Left stick as a 4-way direction edge (menu navigation): set only on the frame the stick leaves the centre. */
  stickDir: 'up' | 'down' | 'left' | 'right' | null;
  /** True when any stick or button is active (to switch the HUD to gamepad mode). */
  active: boolean;
}


/** prev = button states of the previous frame (mutated to the current ones). */
export function readPad(snap: PadSnapshot, prev: boolean[], dt: number, prevStick: { dir: string | null } = { dir: null }, table: PadTable = PAD_BUTTONS): PadFrame {
  const down = (i: number): boolean => {
    const b = snap.buttons[i];
    return !!b && (b.pressed || b.value > 0.5);
  };
  const l = stick(snap.axes[0] ?? 0, snap.axes[1] ?? 0);
  const r = stick(snap.axes[2] ?? 0, snap.axes[3] ?? 0);
  const pressed: ActionId[] = [];
  const released: ActionId[] = [];
  const edges: number[] = [];
  for (let i = 0; i <= 15; i++) {
    const d = down(i);
    if (d && !prev[100 + i]) edges.push(i);
    prev[100 + i] = d;
  }
  for (const [action, idx] of Object.entries(table) as [ActionId, number][]) {
    const now = down(idx);
    if (now && !prev[idx]) pressed.push(action);
    if (!now && prev[idx]) released.push(action);
    prev[idx] = now;
  }
  const startNow = down(PAD_PAUSE_BUTTON);
  const pausePressed = startNow && !prev[PAD_PAUSE_BUTTON];
  prev[PAD_PAUSE_BUTTON] = startNow;
  // 4-way direction of the left stick with hysteresis so one push is one step
  const mag = Math.hypot(l.x, l.y);
  let dirNow: 'up' | 'down' | 'left' | 'right' | null = null;
  if (mag > 0.55) dirNow = Math.abs(l.x) > Math.abs(l.y) ? (l.x > 0 ? 'right' : 'left') : l.y > 0 ? 'down' : 'up';
  const stickDir = dirNow && dirNow !== prevStick.dir ? dirNow : null;
  if (mag < 0.3) prevStick.dir = null;
  else if (dirNow) prevStick.dir = dirNow;
  const active = l.x !== 0 || l.y !== 0 || r.x !== 0 || r.y !== 0 || pressed.length > 0 || pausePressed;
  return {
    moveX: l.x,
    moveZ: -l.y, // stick up is −1
    lookDx: lookCurve(r.x) * LOOK_RATE * dt,
    lookDy: lookCurve(r.y) * LOOK_RATE * dt,
    pressed,
    released,
    pausePressed,
    edges,
    stickDir,
    active,
  };
}

/** First connected pad (standard mapping preferred) from navigator.getGamepads(). */
export function pickPad(pads: ArrayLike<Gamepad | null> | undefined): Gamepad | null {
  if (!pads) return null;
  let any: Gamepad | null = null;
  for (let i = 0; i < pads.length; i++) {
    const p = pads[i];
    if (!p || !p.connected) continue;
    if (p.mapping === 'standard') return p;
    any ??= p;
  }
  return any;
}
