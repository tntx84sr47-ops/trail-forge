/* S-9c30e9f — keyboard F held → released must really loose an arrow / stone in the sim (the router sent «aim off» before
   «fire», and the bow / sling refuse a shot without aim), and never behind a window opened mid-draw. */
import { describe, expect, it } from 'vitest';
import { ActionRouter } from '../client/src/input/dispatch.ts';
import { createControlState } from '../client/src/input/controls.ts';
import { createGame } from '../shared/index.ts';
import type { GameCommand, PanelId } from '../shared/types.ts';

function rig(tool: string) {
  const g = createGame({ seed: 5 });
  g.command({ type: 'setFamily', on: false });
  g.state.inventory.push({ id: tool, qty: 1 } as never, { id: 'blunt_arrow', qty: 10 } as never, { id: 'stone', qty: 10 } as never);
  g.state.hotbar[g.state.hotbarIndex] = tool as never;
  const r = new ActionRouter(createControlState(), {
    command: (c: GameCommand) => g.command(c),
    panel: () => (g.state.panel ?? null) as PanelId | null,
    hotbarIndex: () => g.state.hotbarIndex,
    hotbarCount: () => 6,
    mounted: () => false,
    aiming: () => !!g.state.player.aiming,
  });
  const ammo = () => g.state.inventory.filter((x) => (x.id === 'blunt_arrow' || x.id === 'stone') && x.uid === undefined).reduce((a, x) => a + x.qty, 0);
  const hold = (s: number) => { for (let t = 0; t < s; t += 0.05) g.tick(0.05); };
  return { g, r, ammo, hold };
}

describe('S-9c30e9f keyboard hold → release', () => {
  for (const tool of ['bow', 'sling']) {
    it(`${tool}: F up after a full hold spends one`, () => {
      const { r, ammo, hold } = rig(tool);
      const a0 = ammo();
      r.press('aim', { fireOnRelease: true });
      hold(1.2);
      r.release('aim');
      expect(ammo()).toBe(a0 - 1);
    });
  }
  it('a window opened mid-draw: F up shoots nothing', () => {
    const { g, r, ammo, hold } = rig('bow');
    const a0 = ammo();
    r.press('aim', { fireOnRelease: true });
    hold(1.2);
    g.command({ type: 'openPanel', panel: 'inventory' });
    r.update();
    r.release('aim');
    expect(ammo()).toBe(a0);
  });
});
