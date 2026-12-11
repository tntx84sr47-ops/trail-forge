import { afterEach, describe, expect, it, vi } from 'vitest';
import { DesktopInput, createControlState } from '../client/src/input/controls.ts';
import type { RouterDeps } from '../client/src/input/dispatch.ts';
import type { GameCommand, PanelId } from '../shared/types.ts';

// Exercise the production DesktopInput listeners and poll loop, not a duplicated
// input implementation. Node DOM and Gamepad API stubs; no physical pad or OS events.
function rig() {
  const win = new EventTarget();
  const doc = Object.assign(new EventTarget(), {
    documentElement: { dataset: {} },
    pointerLockElement: null,
    getElementById: () => null,
  });
  const canvas = Object.assign(new EventTarget(), {
    closest: () => null,
    requestPointerLock: () => Promise.reject(new Error('fixture denies pointer lock')),
  });
  let panel: PanelId | null = null;
  let aiming = false;
  let pad: Gamepad | null = null;
  const cmds: GameCommand[] = [];
  vi.stubGlobal('window', win);
  vi.stubGlobal('document', doc);
  vi.stubGlobal('localStorage', undefined);
  vi.stubGlobal('navigator', { getGamepads: () => pad ? [pad] : [] });
  const deps: RouterDeps = {
    command: c => {
      cmds.push(c);
      if (c.type === 'aim') aiming = c.on;
      if (c.type === 'openPanel') panel = c.panel;
    },
    panel: () => panel,
    hotbarIndex: () => 0,
    hotbarCount: () => 6,
    mounted: () => false,
    aiming: () => aiming,
  };
  const state = createControlState();
  const input = new DesktopInput(canvas as unknown as HTMLElement, state, deps);
  const frame = () => {
    // main.ts consumes one-shot action flags and resets per-frame movement.
    state.action = state.sprint = state.crouch = false;
    state.moveX = state.moveZ = 0;
    input.sample();
  };
  const setPad = (buttons: number[] | null) => {
    pad = buttons === null ? null : {
      connected: true, mapping: 'standard', axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, (_, i) => ({
        pressed: buttons.includes(i), value: buttons.includes(i) ? 1 : 0,
      })),
    } as unknown as Gamepad;
  };
  function event(type: string, props: Record<string, unknown>) {
    win.dispatchEvent(Object.assign(new Event(type), props));
  }
  const mouse = (type: string, button: number) => event(type, {
    pointerType: 'mouse', button, clientX: 100, clientY: 100,
    // EventTarget's target is read-only; see the canvas probe below.
  });
  // The production pointerdown listener calls isWorld(event.target); give the
  // mock window the exact shape of a world look zone for these test events.
  Object.assign(win, { closest: (selector: string) => selector.includes('.look-pad') ? canvas : null });
  return { cmds, state, frame, setPad, mouse,
    key: (type: string, code: string) => event(type, { code, repeat: false }),
    panel: (p: PanelId | null) => { panel = p; },
    aiming: () => aiming,
    countFire: () => cmds.filter(c => c.type === 'fire').length,
  };
}

afterEach(() => vi.unstubAllGlobals());

describe('INPUT-06: real input owner transition contracts (mock devices)', () => {
  it('releasing LT while inventory owns the controller does not leave aim stuck', () => {
    const r = rig();
    r.setPad([6]); r.frame();
    expect(r.aiming()).toBe(true);
    r.panel('inventory'); r.frame();
    r.setPad([]); r.frame();
    r.panel(null); r.frame();
    expect(r.aiming()).toBe(false);
    expect(r.countFire()).toBe(0);
    r.setPad([6]); r.frame();
    expect(r.aiming()).toBe(true);
    r.setPad([]); r.frame();
    expect(r.aiming()).toBe(false);
  });

  it('disconnect cancels a held primary action; fresh controller press works', () => {
    const r = rig();
    r.setPad([7]); r.frame();
    expect(r.state.action).toBe(true);
    r.setPad(null); r.frame();
    expect(r.state.action).toBe(false);
    r.frame();
    expect(r.state.action).toBe(false);
    r.setPad([]); r.frame();
    expect(r.state.action).toBe(false);
    r.setPad([7]); r.frame();
    expect(r.state.action).toBe(true);
    r.setPad([]); r.frame();
    expect(r.state.action).toBe(false);
  });

  it('mouse pointercancel is not a fallback click when keyboard aim is held', () => {
    const r = rig();
    r.key('keydown', 'KeyF');
    expect(r.aiming()).toBe(true);
    r.mouse('pointerdown', 0); // refused pointer lock, fallback drag begins
    r.mouse('pointercancel', 0);
    expect(r.countFire()).toBe(0);
  });

  it('intentional short mouse pointerup still acts during keyboard aim', () => {
    const r = rig();
    r.key('keydown', 'KeyF');
    expect(r.aiming()).toBe(true);
    r.mouse('pointerdown', 0);
    r.mouse('pointerup', 0);
    expect(r.countFire()).toBe(1);
  });
});
