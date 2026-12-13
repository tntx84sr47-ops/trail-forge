/**
 * Grok: how you get on and off a horse, and the pace while you ride.
 *
 * The rider snaps onto the saddle (the horse stays where it stands) and steps off to a clear side.
 * No slide through the body. The camera ease is a pure offset the client adds for a short time.
 * Pace is walk / trot / canter / gallop / stop. Absent pace = the old full ride, so old saves match.
 */
import type { GameState } from './types.ts';
import type { HeightContext } from './terrain.ts';
import { forwardOf, offsetAlong, rightOf } from './math.ts';
import { startHorseDash } from './horse-aa.ts';
import { waterAt } from './world/water.ts';
import { pushOutOfSolids } from './world/player-solids.ts';

export type RideGear = 'stop' | 'walk' | 'trot' | 'canter' | 'gallop';

/** Metres to the side of the horse's origin. Clears the barrel plus the rider's shoulders. */
export const DISMOUNT_SIDE = 1.2;
/** How long the camera eases after a mount or a dismount, seconds. */
export const RIDE_EASE_SEC = 0.5;
const SWIM_DEPTH = 1.3;

const PACE: Record<RideGear, number> = {
  stop: 0,
  walk: 0.22,
  trot: 0.42,
  canter: 0.68,
  gallop: 1,
};

export function isRideGear(g: unknown): g is RideGear {
  return g === 'stop' || g === 'walk' || g === 'trot' || g === 'canter' || g === 'gallop';
}

/** 1 when not riding or when no pace was chosen (old full ride). */
export function ridePaceMul(state: GameState): number {
  if (!state.player.mounted) return 1;
  const g = state.player.rideGear;
  if (!g) return 1;
  return PACE[g];
}

/**
 * How much of the wish speed to use. On foot, and on a horse with no chosen pace, the stick stays analog.
 * A chosen pace is the whole speed: a light push still walks, trots, canters or gallops. Stop ignores the stick.
 */
export function rideThrust(mounted: boolean, gear: RideGear | undefined, inputLen: number): number {
  const analog = Math.min(1, inputLen);
  if (!mounted || !gear) return analog;
  if (gear === 'stop') return 0;
  return inputLen > 0.12 ? 1 : 0;
}

/** Leg-cycle speed (m/s) for the horse mesh. Dash stays the fastest. */
export function rideVisualMps(pace: RideGear | undefined, dashing: boolean): number {
  if (dashing) return 7.2;
  if (pace === 'walk') return 1.3;
  if (pace === 'trot') return 3.1;
  if (pace === 'canter') return 5.1;
  if (pace === 'stop') return 0;
  return 6.2;
}

/**
 * Holding Gallop is the burst (the old Dash button). `sprinting` is the hold.
 * Returns whether the hold is still active, so the next frame can see the edge.
 */
export function noteGallopHold(state: GameState, sprinting: boolean, wasHeld: boolean): boolean {
  const held = !!sprinting && !!state.player.mounted && state.player.rideGear === 'gallop';
  if (held && !wasHeld) startHorseDash(state);
  return held;
}

/** Dust at the hooves. Bigger and more puffs as the pace rises. None when standing or stopped. */
export function hoofPuff(pace: RideGear | undefined, speed: number): { n: number; size: number } | null {
  if (!(speed > 0.4) || !pace || pace === 'stop') return null;
  if (pace === 'walk') return { n: 1, size: 0.35 };
  if (pace === 'trot') return { n: 2, size: 0.55 };
  if (pace === 'canter') return { n: 3, size: 0.8 };
  return { n: 4, size: 1.15 };
}

const PACE_ORDER: RideGear[] = ['stop', 'walk', 'trot', 'canter', 'gallop'];

/** D-pad left/right while riding. dir −1 is slower, +1 is faster. */
export function stepRideGear(cur: RideGear | undefined, dir: -1 | 1): RideGear {
  const i = Math.max(0, PACE_ORDER.indexOf(cur ?? 'gallop'));
  return PACE_ORDER[Math.max(0, Math.min(PACE_ORDER.length - 1, i + dir))]!;
}

/**
 * Walk turns tight and answers a small stick. Gallop keeps a wide radius and
 * ignores a light sideways push. Strafe is reduced so the horse turns instead of sliding.
 */
export function rideSteer(
  gear: RideGear | undefined,
  moveX: number,
  moveZ: number,
  dt: number,
): { x: number; z: number; yaw: number } {
  const pace = gear ?? 'gallop';
  const tight = pace === 'walk' || pace === 'trot' || pace === 'stop';
  const curve = tight ? 1 : 1.85;
  const ax = Math.sign(moveX) * Math.pow(Math.abs(Math.min(1, Math.max(-1, moveX))), curve);
  const rate = pace === 'walk' || pace === 'stop' ? 2.1 : pace === 'trot' ? 1.45 : pace === 'canter' ? 0.95 : 0.62;
  const moving = Math.hypot(moveX, moveZ) > 0.05;
  return { x: ax * (tight ? 0.35 : 0.12), z: moveZ, yaw: moving ? ax * rate * Math.max(0, dt) : 0 };
}

/**
 * Camera follow while riding. A higher lerpPow is a slower catch-up (no snap on mount).
 * Gallop sits higher and further back and lags more than a walk.
 */
export function rideFollow(opts: { mounted: boolean; gear?: RideGear; ease: number; feel: boolean }): { lerpPow: number; boom: number; lift: number } {
  if (!opts.feel || !opts.mounted) return { lerpPow: 0.0012, boom: 0, lift: 0 };
  const fast = opts.gear === 'gallop' || opts.gear === 'canter';
  const easing = opts.ease > 0.02;
  return {
    lerpPow: easing ? 0.28 : fast ? 0.07 : 0.02,
    boom: fast ? 1.2 : 0.25,
    lift: fast ? 0.55 : 0.12,
  };
}

export function setRideGear(state: GameState, gear: unknown): void {
  if (!state.player.mounted || !isRideGear(gear)) return;
  state.player.rideGear = gear;
  const h = state.horses.find((x) => x.mounted);
  if (h) h.pace = gear;
}

export function tickRideEase(state: GameState, dt: number): void {
  const t = state.player.rideEase ?? 0;
  if (t > 0) state.player.rideEase = t > dt ? t - dt : 0;
  if (!state.player.mounted) return;
  const h = state.horses.find((x) => x.mounted);
  if (h && state.player.rideGear) h.pace = state.player.rideGear;
}

/** Camera offset that shrinks to nothing as `ease` runs out. `side` -1 is the rider's left. */
export function cameraEaseShift(ease: number, side: number, yaw: number): { x: number; y: number; z: number } {
  if (!(ease > 0)) return { x: 0, y: 0, z: 0 };
  const k = Math.min(1, ease / RIDE_EASE_SEC);
  const back = forwardOf(yaw);
  const right = rightOf(yaw);
  return {
    x: -back.x * 0.75 * k + right.x * 0.5 * k * side,
    y: 0.32 * k,
    z: -back.z * 0.75 * k + right.z * 0.5 * k * side,
  };
}

/** Left first (the near side), then right, then behind. The last resort is still beside the horse. */
export function dismountXZ(
  yaw: number,
  hx: number,
  hz: number,
  blocked: (x: number, z: number) => boolean,
): { x: number; z: number; side: -1 | 1 } {
  const left = offsetAlong(yaw, 0, -DISMOUNT_SIDE);
  const right = offsetAlong(yaw, 0, DISMOUNT_SIDE);
  const back = offsetAlong(yaw, -1.35, 0);
  const spots: { x: number; z: number; side: -1 | 1 }[] = [
    { x: hx + left.x, z: hz + left.z, side: -1 },
    { x: hx + right.x, z: hz + right.z, side: 1 },
    { x: hx + back.x, z: hz + back.z, side: -1 },
  ];
  for (const s of spots) if (!blocked(s.x, s.z)) return s;
  return spots[0]!;
}

function spotBlocked(ctx: HeightContext, state: GameState, horseGround: number, x: number, z: number): boolean {
  const ground = ctx.heightAt(x, z);
  if (Math.abs(ground - horseGround) > 1.45) return true;
  const w = waterAt(ctx, x, z, SWIM_DEPTH);
  if (w.kind === 'deep' || w.kind === 'ford') return true;
  const pos = { x, z };
  pushOutOfSolids(pos, state.villages);
  return Math.hypot(pos.x - x, pos.z - z) > 0.04;
}

/** Snap the rider onto the saddle. The horse does not jump to the rider. */
export function seatOnMount(state: GameState, ctx: HeightContext): void {
  const h = state.horses.find((x) => x.mounted) ?? state.horses.find((x) => x.tamed);
  const p = state.player;
  if (!h) return;
  const yaw = Number.isFinite(h.yaw) ? h.yaw : p.yaw;
  const seat = offsetAlong(yaw, 0.18, 0);
  p.position.x = h.x + seat.x;
  p.position.z = h.z + seat.z;
  p.position.y = ctx.heightAt(p.position.x, p.position.z) + (p.crouching ? 0.7 : 1);
  p.yaw = yaw;
  p.velocity.x = 0;
  p.velocity.z = 0;
  if (!p.rideGear) p.rideGear = 'gallop';
  h.pace = p.rideGear;
  p.rideEase = RIDE_EASE_SEC;
  p.rideEaseSide = 0;
}

/** Step off to a clear side. Flags clear even when no horse is marked ridden. */
export function stepOffMount(state: GameState, ctx: HeightContext): void {
  const p = state.player;
  const h = state.horses.find((x) => x.mounted) ?? (p.mounted ? state.horses.find((x) => x.tamed) : undefined);
  if (h) {
    const ground = ctx.heightAt(h.x, h.z);
    const spot = dismountXZ(h.yaw, h.x, h.z, (x, z) => spotBlocked(ctx, state, ground, x, z));
    p.position.x = spot.x;
    p.position.z = spot.z;
    p.position.y = ctx.heightAt(spot.x, spot.z) + (p.crouching ? 0.7 : 1);
    p.rideEaseSide = spot.side;
    h.mounted = false;
    h.dashT = 0;
    h.pace = undefined;
  } else {
    p.rideEaseSide = -1;
  }
  p.mounted = false;
  p.velocity.x = 0;
  p.velocity.z = 0;
  if (p.anim === 'ride_horse') p.anim = 'idle';
  p.rideEase = RIDE_EASE_SEC;
}
