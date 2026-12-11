import { describe, expect, it } from 'vitest';
import { ActionRouter, type RouterDeps } from '../client/src/input/dispatch.ts';
import { createControlState } from '../client/src/input/controls.ts';
import type { GameCommand } from '../shared/types.ts';

// Independent INPUT-06 regression for the real router. This is not a browser or projectile test.
function rig() {
  const cmds: GameCommand[] = [];
  let aiming = false;
  const deps: RouterDeps = {
    command: (c) => {
      cmds.push(c);
      if (c.type === 'aim') aiming = c.on;
    },
    panel: () => null,
    hotbarIndex: () => 0,
    hotbarCount: () => 6,
    mounted: () => false,
    aiming: () => aiming,
  };
  const state = createControlState();
  const router = new ActionRouter(state, deps);
  const countFire = () => cmds.filter((c) => c.type === 'fire').length;
  return { router, state, cmds, countFire };
}

describe('INPUT-06: normal release versus involuntary cancellation', () => {
  it('window blur cancels keyboard aim without firing or leaving movement held', () => {
    const { router, state, cmds, countFire } = rig();
    router.press('forward');
    router.press('aim', { fireOnRelease: true }); // default KeyF path from DesktopInput
    router.update();
    expect(state.moveZ).toBe(1);
    router.releaseAll(); // DesktopInput's window blur handler
    router.update();
    expect(state.moveZ).toBe(0);
    expect(router.held.size).toBe(0);
    expect(cmds).toContainEqual({ type: 'aim', on: false });
    expect(countFire(), 'cancellation is not the user intentionally releasing F').toBe(0);
    router.release('aim'); // delayed keyup after focus is restored
    expect(countFire()).toBe(0);
  });

  it('intentional keyboard release still fires exactly once, including repeated keyup', () => {
    const { router, countFire } = rig();
    router.press('aim', { fireOnRelease: true });
    router.release('aim');
    router.release('aim');
    expect(countFire()).toBe(1);
  });

  it('cancel after an intentional primary fire does not fire again', () => {
    const { router, countFire } = rig();
    router.press('aim', { fireOnRelease: true });
    router.press('primary');
    expect(countFire()).toBe(1);
    router.releaseAll();
    router.release('aim');
    expect(countFire()).toBe(1);
  });

  it('mouse aim cancellation does not fire, and fresh keyboard aim works after cancellation', () => {
    const { router, countFire } = rig();
    router.press('aim');
    router.releaseAll();
    expect(countFire()).toBe(0);
    router.press('aim', { fireOnRelease: true });
    router.release('aim');
    expect(countFire()).toBe(1);
  });
});
