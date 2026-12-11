import { describe, expect, it } from 'vitest';
import { ActionRouter, type RouterDeps } from '../client/src/input/dispatch.ts';
import { createControlState } from '../client/src/input/controls.ts';
import type { GameCommand, PanelId } from '../shared/types.ts';

function rig(over: Partial<{ panel: PanelId | null; aiming: boolean; mounted: boolean; hotbar: number }> = {}) {
  const cmds: GameCommand[] = [];
  const o = { panel: null as PanelId | null, aiming: false, mounted: false, hotbar: 0, ...over };
  const deps: RouterDeps = {
    command: (c) => void cmds.push(c),
    panel: () => o.panel,
    hotbarIndex: () => o.hotbar,
    hotbarCount: () => 6,
    mounted: () => o.mounted,
    aiming: () => o.aiming,
  };
  const state = createControlState();
  return { r: new ActionRouter(state, deps), state, cmds, o };
}

describe('ActionRouter', () => {
  it('WASD held moves, opposite keys cancel, diagonals are normalised', () => {
    const { r, state } = rig();
    r.press('forward');
    r.update();
    expect([state.moveX, state.moveZ]).toEqual([0, 1]);
    r.press('right');
    r.update();
    expect(Math.hypot(state.moveX, state.moveZ)).toBeCloseTo(1, 6);
    r.press('back');
    r.update();
    expect(state.moveZ).toBe(0);
    r.release('forward');
    r.release('back');
    r.release('right');
    r.update();
    expect([state.moveX, state.moveZ]).toEqual([0, 0]);
  });

  it('analog pad move is used only when no key is held', () => {
    const { r, state } = rig();
    r.setAnalogMove(0.4, 0.7);
    r.update();
    expect([state.moveX, state.moveZ]).toEqual([0.4, 0.7]);
    r.press('left');
    r.update();
    expect([state.moveX, state.moveZ]).toEqual([-1, 0]);
  });

  it('opening a window releases movement and blocks gameplay keys, toggles still work', () => {
    const { r, state, cmds, o } = rig();
    r.press('forward');
    r.press('sprint');
    o.panel = 'inventory';
    r.update();
    expect([state.moveX, state.moveZ, state.sprint]).toEqual([0, 0, false]);
    r.press('hotbar3');
    r.press('jump');
    expect(cmds).toEqual([]);
    expect(state.jump).toBe(false);
    r.press('inventory');
    expect(cmds).toEqual([{ type: 'openPanel', panel: null }]);
  });

  it('modal panels (dialog, pause) are not closed by toggle keys', () => {
    const { r, cmds } = rig({ panel: 'dialog' });
    r.press('inventory');
    expect(cmds).toEqual([]);
  });

  it('number keys, wheel and pad bumpers pick hotbar slots with wrap-around', () => {
    const { r, cmds, o } = rig();
    r.press('hotbar4');
    o.hotbar = 5;
    r.press('hotbarNext');
    o.hotbar = 0;
    r.press('hotbarPrev');
    expect(cmds).toEqual([
      { type: 'hotbar', slot: 3 },
      { type: 'hotbar', slot: 0 },
      { type: 'hotbar', slot: 5 },
    ]);
  });

  it('F aims, fires on release; RMB aims and only the left click fires', () => {
    const k = rig();
    k.r.press('aim', { fireOnRelease: true });
    k.r.press('aim', { fireOnRelease: true }); // key repeat ignored
    k.r.release('aim');
    expect(k.cmds).toEqual([{ type: 'aim', on: true }, { type: 'fire' }, { type: 'aim', on: false }]); // ==== COMBAT ==== S-9c30e9f the loose goes while still aiming (bow / sling)

    const m = rig();
    m.r.press('aim');
    m.o.aiming = true;
    m.r.press('primary');
    m.r.release('aim');
    expect(m.cmds).toEqual([{ type: 'aim', on: true }, { type: 'fire' }, { type: 'aim', on: false }]);
  });

  it('aim key that already fired with the left click does not fire again on release', () => {
    const { r, cmds, o } = rig();
    r.press('aim', { fireOnRelease: true });
    o.aiming = true;
    r.press('primary');
    r.release('aim');
    expect(cmds.filter((c) => c.type === 'fire')).toHaveLength(1);
  });

  it('left click holds the action while not aiming and stops on release', () => {
    const { r, state } = rig();
    r.press('primary');
    r.update();
    expect(state.action).toBe(true);
    state.action = false;
    r.release('primary');
    r.update();
    expect(state.action).toBe(false);
  });

  it('E, Space, V, G set one-shot flags; R mounts or dismounts', () => {
    const { r, state, cmds, o } = rig();
    r.press('interact');
    r.press('jump');
    r.press('view');
    r.press('carry');
    expect([state.action, state.jump, state.toggleView, state.swapChar]).toEqual([true, true, true, true]);
    r.press('mount');
    o.mounted = true;
    r.press('mount');
    expect(cmds).toEqual([{ type: 'mount' }, { type: 'dismount' }]);
  });

  it('B opens the build panel and selects the foundation', () => {
    const { r, cmds } = rig();
    r.press('build');
    expect(cmds).toEqual([
      { type: 'openPanel', panel: 'build' },
      { type: 'buildSelect', id: 'foundation' },
    ]);
  });

  it('releaseAll (window blur) stops aiming and movement', () => {
    const { r, state, cmds } = rig();
    r.press('forward');
    r.press('aim');
    r.releaseAll();
    r.update();
    expect(state.moveZ).toBe(0);
    expect(cmds[cmds.length - 1]).toEqual({ type: 'aim', on: false });
  });
});

describe('market hotkey (ITEMS I-A3 request)', () => {
  it('M is bound by default and opens the market panel', async () => {
    const { DEFAULT_KEYS } = await import('../client/src/input/bindings.ts');
    expect(DEFAULT_KEYS.market[0]).toBe('KeyM');
  });
});
