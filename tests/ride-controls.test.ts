/**
 * Mount snaps the rider onto the horse (the horse stays), dismount steps off to a clear side,
 * and a pace gear changes speed. Stop ignores the stick.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { cameraEaseShift, dismountXZ, DISMOUNT_SIDE, hoofPuff, noteGallopHold, rideFollow, rideSteer, rideThrust, stepRideGear } from '../shared/ride-controls.ts';
function beside() {
  const g = createGame({ seed: 11 });
  const h = g.state.horses[0]!;
  h.tamed = true;
  h.summoned = true;
  h.mounted = false;
  h.yaw = 0.4;
  const p = g.state.player.position;
  p.x = h.x + 2;
  p.z = h.z + 1;
  p.y = g.heightAt(p.x, p.z) + 1;
  g.state.player.mounted = false;
  return { g, h };
}

describe('ride controls', () => {
  it('mount snaps the rider onto the saddle and leaves the horse where it stands', () => {
    const { g, h } = beside();
    const hx = h.x;
    const hz = h.z;
    g.command({ type: 'mount' });
    expect(g.state.player.mounted).toBe(true);
    expect(h.x).toBe(hx);
    expect(h.z).toBe(hz);
    expect(Math.hypot(g.state.player.position.x - h.x, g.state.player.position.z - h.z)).toBeLessThan(0.4);
    expect(g.state.player.rideGear).toBe('gallop');
    expect(g.state.player.rideEase).toBeGreaterThan(0);
  });

  it('dismount steps off to the side, clear of the horse, and eases the camera', () => {
    const { g, h } = beside();
    g.command({ type: 'mount' });
    const hx = h.x;
    const hz = h.z;
    g.command({ type: 'dismount' });
    expect(g.state.player.mounted).toBe(false);
    expect(h.mounted).toBe(false);
    expect(h.x).toBe(hx);
    expect(h.z).toBe(hz);
    const d = Math.hypot(g.state.player.position.x - h.x, g.state.player.position.z - h.z);
    expect(d).toBeGreaterThanOrEqual(DISMOUNT_SIDE - 0.05);
    expect(g.state.player.rideEase).toBeGreaterThan(0);
    expect(g.state.player.rideEaseSide === -1 || g.state.player.rideEaseSide === 1).toBe(true);
    const shift = cameraEaseShift(g.state.player.rideEase ?? 0, g.state.player.rideEaseSide ?? 0, g.state.player.yaw);
    expect(shift.y).toBeGreaterThan(0);
    expect(Math.hypot(shift.x, shift.z)).toBeGreaterThan(0);
    expect(cameraEaseShift(0, -1, 0)).toEqual({ x: 0, y: 0, z: 0 });
    const later = cameraEaseShift(0.1, g.state.player.rideEaseSide ?? -1, 0);
    expect(later.y).toBeLessThan(shift.y);
  });

  it('prefers the left side and uses the right when the left is blocked', () => {
    const left = dismountXZ(0, 10, 20, () => false);
    expect(left.side).toBe(-1);
    expect(left.x).toBeCloseTo(10 + DISMOUNT_SIDE, 5);
    const right = dismountXZ(0, 10, 20, (x) => x > 10);
    expect(right.side).toBe(1);
    expect(right.x).toBeCloseTo(10 - DISMOUNT_SIDE, 5);
  });

  it('a blocked left side steps off to the right, still clear of the horse', () => {
    const { g, h } = beside();
    g.command({ type: 'mount' });
    const spot = dismountXZ(h.yaw, h.x, h.z, (x, z) => {
      const left = dismountXZ(h.yaw, h.x, h.z, () => false);
      return Math.hypot(x - left.x, z - left.z) < 0.2;
    });
    expect(spot.side).toBe(1);
    expect(Math.hypot(spot.x - h.x, spot.z - h.z)).toBeGreaterThanOrEqual(DISMOUNT_SIDE - 0.05);
  });

  it('walk is slower than gallop, and stop does not move', () => {
    const { g } = beside();
    g.command({ type: 'mount' });
    const start = { ...g.state.player.position };
    g.command({ type: 'rideGear', gear: 'gallop' });
    g.command({ type: 'move', x: 0, z: 1, sprint: true });
    g.tick(0.5);
    const gallop = Math.hypot(g.state.player.position.x - start.x, g.state.player.position.z - start.z);

    const { g: g2 } = beside();
    g2.command({ type: 'mount' });
    const start2 = { ...g2.state.player.position };
    g2.command({ type: 'rideGear', gear: 'walk' });
    g2.command({ type: 'move', x: 0, z: 1, sprint: false });
    g2.tick(0.5);
    const walk = Math.hypot(g2.state.player.position.x - start2.x, g2.state.player.position.z - start2.z);
    expect(walk).toBeGreaterThan(0.2);
    expect(walk).toBeLessThan(gallop * 0.5);

    const { g: g3 } = beside();
    g3.command({ type: 'mount' });
    g3.command({ type: 'rideGear', gear: 'stop' });
    const stopped = { x: g3.state.player.position.x, z: g3.state.player.position.z };
    g3.command({ type: 'move', x: 0, z: 1, sprint: true });
    g3.tick(0.5);
    expect(Math.hypot(g3.state.player.position.x - stopped.x, g3.state.player.position.z - stopped.z)).toBeLessThan(0.05);
    expect(rideThrust(true, 'stop', 1)).toBe(0);
    expect(rideThrust(true, 'trot', 0.2)).toBe(1);
    expect(rideThrust(false, 'trot', 0.2)).toBeCloseTo(0.2);
  });

  it('holding Gallop is the burst; a second hold while it is running does not restart it', () => {
    const { g, h } = beside();
    g.command({ type: 'mount' });
    g.command({ type: 'rideGear', gear: 'gallop' });
    expect(noteGallopHold(g.state, true, false)).toBe(true);
    expect(h.dashT).toBeGreaterThan(0);
    const left = h.dashT ?? 0;
    noteGallopHold(g.state, true, true);
    expect(h.dashT).toBeLessThanOrEqual(left);
    const walk = beside();
    walk.g.command({ type: 'mount' });
    walk.g.command({ type: 'rideGear', gear: 'walk' });
    noteGallopHold(walk.g.state, true, false);
    expect(walk.h.dashT ?? 0).toBe(0);
  });

  it('hoof dust grows with the pace and is quiet when stopped', () => {
    expect(hoofPuff('stop', 4)).toBeNull();
    expect(hoofPuff('walk', 0)).toBeNull();
    const walk = hoofPuff('walk', 2)!;
    const gallop = hoofPuff('gallop', 8)!;
    expect(gallop.n).toBeGreaterThan(walk.n);
    expect(gallop.size).toBeGreaterThan(walk.size);
  });

  it('walk turns tighter than gallop, and the gallop camera lags and sits higher', () => {
    const walk = rideSteer('walk', 1, 1, 0.1);
    const gallop = rideSteer('gallop', 1, 1, 0.1);
    expect(Math.abs(walk.yaw)).toBeGreaterThan(Math.abs(gallop.yaw));
    expect(Math.abs(rideSteer('gallop', 0.2, 1, 0.1).yaw)).toBeLessThan(Math.abs(gallop.yaw) * 0.5);
    expect(stepRideGear('trot', 1)).toBe('canter');
    expect(stepRideGear('gallop', 1)).toBe('gallop');
    expect(stepRideGear('stop', -1)).toBe('stop');
    const glide = rideFollow({ mounted: true, gear: 'walk', ease: 0.4, feel: true });
    const fast = rideFollow({ mounted: true, gear: 'gallop', ease: 0, feel: true });
    const old = rideFollow({ mounted: true, gear: 'gallop', ease: 0.4, feel: false });
    expect(glide.lerpPow).toBeGreaterThan(old.lerpPow);
    expect(fast.lift).toBeGreaterThan(glide.lift);
    expect(fast.boom).toBeGreaterThan(0);
  });
});
