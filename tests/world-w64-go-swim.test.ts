import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { divingStone, faceWaterYaw, onDivingStone, showSwimButton, swimWalkTarget, SWIM_ARRIVE_R, SWIM_WALK } from '../shared/world/diving-stone.ts';

/** W64 (S-7ee2a24): the child map's «🏊 Go swimming» — walks the child to the diving stone at the swimming hole. */
describe('W64 go swimming', () => {
  it('the target is on the bank right behind the stone; the button shows only for a child away from the pool', () => {
    const c = createHeightContext(7, 'moontrail', 2);
    const s = divingStone(c.world2)!;
    const to = swimWalkTarget(c.world2)!;
    expect(onDivingStone(s, to.x, to.z)).toBe(false);
    // a few steps forward along the stone and the child is on it
    expect(onDivingStone(s, to.x + s.dx * (SWIM_WALK.behind + 0.5), to.z + s.dz * (SWIM_WALK.behind + 0.5))).toBe(true);
    expect(swimWalkTarget(null)).toBeNull();
    expect(showSwimButton(true, to, c.camp.x, c.camp.z)).toBe(true);
    expect(showSwimButton(false, to, c.camp.x, c.camp.z)).toBe(false);
    expect(showSwimButton(true, null, c.camp.x, c.camp.z)).toBe(false);
    expect(showSwimButton(true, to, to.x + SWIM_WALK.near - 1, to.z)).toBe(false);
  });

  it('in a v2 game: a child at camp walks all the way there, then steps onto the stone', () => {
    const g = createGame({ seed: 7, worldV: 2 } as never);
    g.command({ type: 'setChildMode', on: true });
    const c = createHeightContext(7, 'moontrail', 2);
    const s = divingStone(c.world2)!;
    const to = swimWalkTarget(c.world2)!;
    const pl = g.state.player;
    const start = Math.hypot(to.x - pl.position.x, to.z - pl.position.z);
    expect(start).toBeGreaterThan(100);
    g.command({ type: 'walkTo', x: to.x, z: to.z });
    for (let i = 0; i < 20 * 400 && g.state.walkTarget; i++) {
      g.step();
      g.drainEvents();
    }
    expect(g.state.walkTarget).toBeFalsy();
    expect(Math.hypot(to.x - pl.position.x, to.z - pl.position.z)).toBeLessThan(1.5);
    expect(pl.swimming).toBeFalsy();
    // a few steps forward with the stick (facing the water): on the stone
    pl.yaw = Math.atan2(s.dx, s.dz);
    let onIt = false;
    for (let i = 0; i < 20 * 6 && !onIt; i++) {
      g.command({ type: 'move', x: 0, z: 1 });
      g.step();
      onIt = onDivingStone(s, pl.position.x, pl.position.z) && Math.hypot(pl.position.x - s.x, pl.position.z - s.z) < 0.6;
    }
    g.command({ type: 'move', x: 0, z: 0 });
    for (let i = 0; i < 10; i++) g.step();
    expect(onDivingStone(s, pl.position.x, pl.position.z)).toBe(true);
    expect(pl.position.y).toBeCloseTo(s.y + 1, 1);
  }, 120_000);

  it('W69: at the target the child faces along the stone to the water; elsewhere no turn', () => {
    const c = createHeightContext(7, 'moontrail', 2);
    const s = divingStone(c.world2)!;
    const to = swimWalkTarget(c.world2)!;
    const yaw = faceWaterYaw(c.world2, to.x + 1, to.z)!;
    expect(Math.sin(yaw)).toBeCloseTo(s.dx, 5);
    expect(Math.cos(yaw)).toBeCloseTo(s.dz, 5);
    expect(faceWaterYaw(c.world2, to.x + SWIM_ARRIVE_R + 0.5, to.z)).toBeNull();
    expect(faceWaterYaw(null, to.x, to.z)).toBeNull();
  });
});
