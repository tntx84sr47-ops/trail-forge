/**
 * Horse look and loose-horse behaviour (presentation only).
 *
 * `?horsefx=0` keeps the plain vertex-colour coat. Nothing here reads or writes
 * the player's controls: a jump is the mesh clearing a low rise it is already
 * walking into, and a slide is the hooves skidding when speed is already falling.
 *
 * No `three` import: root tests load this file directly.
 */
/** `?horsecoat=0` keeps every horse bay with no socks or blaze. */
export function horseCoatOn(search?: string): boolean {
  const s = search ?? (typeof location === 'undefined' ? '' : location.search);
  return !/(?:^|[?&])horsecoat=0(?:&|$)/.test(s);
}

export function horseFxOn(search?: string): boolean {
  const s = search ?? (typeof location === 'undefined' ? '' : location.search);
  return !/(?:^|[?&])horsefx=0(?:&|$)/.test(s);
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, Number.isFinite(v) ? v : a));

export interface IdleLife {
  /** 0..1 nose-down graze. Only when the horse is loose and standing. */
  graze: number;
  /** Head yaw, radians. */
  look: number;
  /** Extra tail swing, radians. */
  tail: number;
  /** Weight shift, radians of roll. */
  step: number;
  /** A short snort window, loose and standing. */
  snort: boolean;
  /** Ear flick, radians. */
  ear: number;
  /** 0 open, 1 closed. */
  blink: number;
  /** Nostril flare, 0..1. */
  nostril: number;
}

/** Living face, and the loose horse's idle. `t` is seconds. */
export function idleLife(t: number, mounted: boolean, speed: number): IdleLife {
  const time = Number.isFinite(t) ? t : 0;
  const quiet = !mounted && speed < 0.45;
  const graze = quiet ? Math.max(0, Math.sin(time * 0.35)) ** 2 : 0;
  const look = quiet ? 0.42 * Math.sin(time * 0.22) : 0.06 * Math.sin(time * 0.5);
  const tail = (quiet ? 0.28 : 0.08) * Math.sin(time * 1.6);
  const step = quiet ? 0.045 * Math.sin(time * 0.7) : 0;
  const ear = 0.35 * Math.max(0, Math.sin(time * 2.1));
  const blink = clamp((Math.sin(time * 0.55) - 0.96) / 0.04, 0, 1);
  const nostril = quiet ? 0.12 + 0.1 * Math.sin(time * 1.15) : clamp(speed / 8, 0, 1) * 0.55;
  const u = ((time % 9) + 9) % 9;
  return { graze, look, tail, step, snort: quiet && u < 0.4, ear, blink, nostril };
}

/** Mane and tail: a slow wind plus a faster ripple in canter and gallop. Radians. */
export function hairFlutter(speed: number, time: number, gait: string): number {
  const t = Number.isFinite(time) ? time : 0;
  const wind = 0.04 * Math.sin(t * 1.35);
  const run = gait === 'gallop' ? 0.07 * Math.sin(t * 15) : gait === 'canter' ? 0.035 * Math.sin(t * 9) : 0;
  return wind + run - clamp(speed, 0, 12) * 0.004;
}

/** A low lip ahead (metres of rise) while already moving. Too tall is a stop, not a hop. */
export function shouldJump(speed: number, rise: number): boolean {
  return speed >= 3.2 && rise >= 0.18 && rise <= 0.85;
}

/** Ballistic hop, metres. 0 at takeoff and landing, highest in the middle. */
export function jumpHeight(phase: number, rise: number): number {
  const p = clamp(phase, 0, 1);
  return Math.sin(Math.PI * p) * (0.28 + clamp(rise, 0, 0.9) * 0.35);
}

/**
 * Slide amount 0..1. `decel` is positive when the horse is already slowing (m/s²).
 * Rises quickly, eases back when the braking stops.
 */
export function brakeSlide(decel: number, prev: number, dt: number): number {
  const target = decel > 3.5 ? clamp((decel - 3.5) / 8, 0, 1) : 0;
  const k = 1 - Math.exp(-Math.max(0, dt) * (target > prev ? 12 : 3.5));
  return clamp(prev + (target - prev) * k, 0, 1);
}

/**
 * Seat height the rider is allowed this frame. A hop is followed (about 2.8 m/s);
 * a mount, dismount or a one-frame snap cannot move the hips faster than that.
 */
/** Lid angle, radians. 0 blink is open; 1 covers the eye. The eye itself does not squash. */
export function lidAngle(blink: number): number {
  return 0.15 + clamp(blink, 0, 1) * 1.15;
}

/** True while any signal still says the rider is on the horse. One cleared flag does not drop them. */
export function mountHeld(playerMounted: boolean, horseMounted: boolean, anim: string): boolean {
  return !!(playerMounted || horseMounted || anim === 'ride_horse');
}

export interface FrameRide {
  playerMounted: boolean;
  horseMounted: boolean;
  anim: string;
  /** Saddle height this frame, hop included. */
  saddle: number;
  prev: number;
  dt: number;
}

/** The seat the view publishes this frame. A held jump sits on `saddle` (0.42 m at mid-hop). */
export function frameRider(f: FrameRide): { held: boolean; y: number } {
  const held = mountHeld(f.playerMounted, f.horseMounted, f.anim);
  const y = riderSeatY(f.prev, held ? f.saddle : 0, held, f.dt);
  return { held, y };
}

/** How many motes, and how large, a galloping hoof throws. Sand and a dry road (stone) are the thick ones. */
export function dustBurst(surface: string): { n: number; scale: number } {
  if (surface === 'sand' || surface === 'stone') return { n: 8, scale: 2.2 };
  if (surface === 'grass') return { n: 5, scale: 1.6 };
  return { n: 0, scale: 1 };
}

export function riderSeatY(prev: number, target: number, live: boolean, dt: number): number {
  const goal = live ? (Number.isFinite(target) ? target : prev) : 0;
  const from = Number.isFinite(prev) ? prev : 0;
  const step = Math.max(0, Math.min(0.05, Number.isFinite(dt) ? dt : 0));
  const lim = 2.8 * step;
  const d = goal - from;
  return from + Math.max(-lim, Math.min(lim, d));
}

/** Unit slope normal from three ground samples. `yx` is height at +X, `yz` at +Z. */
export function slopeFrame(y: number, yx: number, yz: number, step = 0.45): { x: number; y: number; z: number } {
  const s = Math.max(0.05, step);
  const nx = -((Number.isFinite(yx) ? yx : y) - y) / s;
  const nz = -((Number.isFinite(yz) ? yz : y) - y) / s;
  const len = Math.hypot(nx, 1, nz) || 1;
  return { x: nx / len, y: 1 / len, z: nz / len };
}

export type HoofMark = 'print' | 'dust' | 'splash' | 'none';

/** What the hoof leaves behind. Prints only on mud and sand. Dust at a gallop. Splash in water. */
export function hoofMark(surface: string, speed: number, landed: boolean): HoofMark {
  if (surface === 'water' && (landed || speed > 1.2)) return 'splash';
  if (landed && (surface === 'mud' || surface === 'sand')) return 'print';
  if (!landed && speed > 6.2 && (surface === 'grass' || surface === 'sand' || surface === 'mud')) return 'dust';
  if (landed && speed > 6.2 && surface === 'grass') return 'dust';
  return 'none';
}
