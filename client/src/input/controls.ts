import { buildLookup, loadBindings, loadPad, type ActionId, type Bindings, type PadTable } from './bindings.ts';
import { ActionRouter, type RouterDeps } from './dispatch.ts';
import { pickPad, readPad } from './gamepad.ts';
import { PadNav, padCapture, type Dir } from './pad-nav.ts';

export interface ControlState {
  moveX: number;
  moveZ: number;
  lookDx: number;
  lookDy: number;
  jump: boolean;
  crouch: boolean;
  sprint: boolean;
  action: boolean;
  toggleView: boolean;
  swapChar: boolean;
}

export function createControlState(): ControlState {
  return {
    moveX: 0,
    moveZ: 0,
    lookDx: 0,
    lookDy: 0,
    jump: false,
    crouch: false,
    sprint: false,
    action: false,
    toggleView: false,
    swapChar: false,
  };
}

export type InputMode = 'touch' | 'kbm' | 'pad';

const NOOP_DEPS: RouterDeps = {
  command: () => {},
  panel: () => null,
  hotbarIndex: () => 0,
  hotbarCount: () => 6,
  mounted: () => false,
  aiming: () => false,
};

/** True while the user is typing in a text field (chat, QA note): game keys must not fire. */
function typing(t: EventTarget | null): boolean {
  const el = t as HTMLElement | null;
  if (!el || !el.tagName) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
}

/**
 * Keyboard + mouse (with pointer lock) + gamepad. Feeds the same ControlState as the touch HUD; discrete actions go
 * through ActionRouter. Bindings are remappable (bindings.ts). Sets <html data-input="touch|kbm|pad"> so the touch
 * stick and look pad can hide while the player uses a keyboard or pad, and come back on the first touch.
 */
export class DesktopInput {
  private lookup: Map<string, ActionId[]>;
  private bindings: Bindings;
  private router: ActionRouter;
  private deps: RouterDeps;
  private mode: InputMode = 'touch';
  private padPrev: boolean[] = [];
  /** Actions the PAD pressed and has not released yet: a disconnect or a window opening must let them go (INPUT-06). */
  private readonly padHeld = new Set<ActionId>();
  private padStick: { dir: string | null } = { dir: null };
  private nav = new PadNav();
  private padTable: PadTable = loadPad();
  private navPanel: string | null = null;
  private lastPoll = performance.now();
  private lastLockLoss = 0;
  private lastWheel = 0;
  // fallback drag-look when the browser has no pointer lock (or it was refused)
  private dragging = false;
  private dragMoved = 0;
  private dragStart = 0;
  private lastX = 0;
  private lastY = 0;
  private state: ControlState;

  private canvas: HTMLElement;

  constructor(canvas: HTMLElement, state: ControlState, deps: RouterDeps = NOOP_DEPS) {
    this.canvas = canvas;
    this.state = state;
    this.deps = deps;
    this.bindings = loadBindings();
    this.lookup = buildLookup(this.bindings);
    this.router = new ActionRouter(state, deps);
    this.setMode('touch');

    window.addEventListener('keydown', (e) => this.onKeyDown(e));
    window.addEventListener('keyup', (e) => this.onKeyUp(e));
    window.addEventListener('blur', () => this.router.releaseAll());

    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    // capture on window: before the first key or click the touch look pad still covers the canvas
    window.addEventListener('pointerdown', (e) => this.isWorld(e.target) && this.onPointerDown(e), true);
    // any finger anywhere (HUD buttons, look zone, dialogs) means the player is on touch again
    window.addEventListener(
      'pointerdown',
      (e) => {
        if (e.pointerType !== 'mouse' && this.mode !== 'touch') this.setMode('touch');
      },
      true,
    );
    window.addEventListener('pointerup', (e) => this.onPointerUp(e));
    window.addEventListener('pointercancel', (e) => this.onPointerUp(e, true)); // a cancelled touch/pen/mouse is never a click (INPUT-06)
    window.addEventListener('pointermove', (e) => this.onPointerMove(e));
    canvas.addEventListener('wheel', (e) => this.onWheel(e), { passive: false });
    document.addEventListener('pointerlockchange', () => this.onLockChange());
    window.addEventListener('tf-bindings-changed', () => {
      this.setBindings(loadBindings());
      this.padTable = loadPad();
    });
  }

  /** Bindings changed in the settings screen. */
  setBindings(b: Bindings): void {
    this.router.releaseAll();
    this.bindings = b;
    this.lookup = buildLookup(b);
  }

  getBindings(): Bindings {
    return this.bindings;
  }

  getMode(): InputMode {
    return this.mode;
  }

  private setMode(m: InputMode): void {
    this.mode = m;
    try {
      document.documentElement.dataset.input = m;
    } catch {
      /* no document in tests */
    }
  }

  private locked(): boolean {
    return document.pointerLockElement === this.canvas;
  }

  /** The canvas, or the transparent touch zones laid over it (not buttons, panels or text fields). */
  private isWorld(t: EventTarget | null): boolean {
    const el = t as HTMLElement | null;
    if (!el || !el.closest) return false;
    return el === this.canvas || !!el.closest('.look-pad, .stick-zone');
  }

  private actionsFor(code: string): ActionId[] {
    return this.lookup.get(code) ?? [];
  }

  private onKeyDown(e: KeyboardEvent): void {
    if (typing(e.target)) return;
    if (e.code === 'Escape') {
      // Chrome swallows Esc while the mouse is locked and only reports the lock loss; guard against a double toggle
      if (performance.now() - this.lastLockLoss < 150) return;
      this.deps.command({ type: 'openPanel', panel: this.deps.panel() ? null : 'pause' });
      return;
    }
    const acts = this.actionsFor(e.code);
    if (!acts.length) return;
    if (this.mode !== 'kbm') this.setMode('kbm');
    // Space and Tab scroll or move focus in a browser
    if (e.code === 'Space' || e.code === 'Tab' || e.code.startsWith('Arrow')) e.preventDefault();
    if (e.repeat) return;
    for (const a of acts) this.router.press(a, { fireOnRelease: a === 'aim' });
  }

  private onKeyUp(e: KeyboardEvent): void {
    for (const a of this.actionsFor(e.code)) this.router.release(a);
  }

  private mouseActions(button: number): ActionId[] {
    return this.actionsFor('Mouse' + button);
  }

  private onPointerDown(e: PointerEvent): void {
    if (e.pointerType !== 'mouse') {
      if (this.mode !== 'touch') this.setMode('touch');
      return;
    }
    if (this.mode !== 'kbm') this.setMode('kbm');
    if (this.deps.panel()) return;
    // first click takes the mouse (look) and is not also a shot or a swing
    if (!this.locked() && this.canvas.requestPointerLock) {
      try {
        const r = this.canvas.requestPointerLock() as unknown as Promise<void> | undefined;
        r?.catch?.(() => {});
      } catch {
        /* refused: drag-look fallback below */
      }
      this.beginDrag(e);
      return;
    }
    for (const a of this.mouseActions(e.button)) this.router.press(a);
  }

  // ==== COMBAT begin ==== S-9c30e9f — Pointer Events send no pointerdown / pointerup for a button pressed or let go while
  // another is held (RMB held to aim + LMB to loose): only a pointermove with `button` set. Treat it as that button.
  private onChord(e: PointerEvent): void {
    const bit = e.button === 0 ? 1 : e.button === 1 ? 4 : e.button === 2 ? 2 : 1 << e.button;
    const acts = this.mouseActions(e.button);
    if (e.buttons & bit) { if (!this.deps.panel()) for (const a of acts) this.router.press(a); }
    else for (const a of acts) this.router.release(a);
  }
  // ==== COMBAT end ====

  private beginDrag(e: PointerEvent): void {
    this.dragging = true;
    this.dragMoved = 0;
    this.dragStart = performance.now();
    this.lastX = e.clientX;
    this.lastY = e.clientY;
  }

  private onPointerMove(e: PointerEvent): void {
    if (e.pointerType !== 'mouse') return;
    if (e.button >= 0 && this.locked()) this.onChord(e); // ==== COMBAT ==== S-9c30e9f a 2nd button while one is held comes as a move
    if (this.locked()) {
      this.state.lookDx += e.movementX * 0.0022;
      this.state.lookDy += e.movementY * 0.0022;
      return;
    }
    if (!this.dragging) return;
    const dx = e.clientX - this.lastX;
    const dy = e.clientY - this.lastY;
    this.dragMoved += Math.abs(dx) + Math.abs(dy);
    this.state.lookDx += dx * 0.005;
    this.state.lookDy += dy * 0.005;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
  }

  private onPointerUp(e: PointerEvent, cancelled = false): void {
    if (e.pointerType !== 'mouse') return;
    if (this.dragging) {
      this.dragging = false;
      // a click without a drag still acts when the lock could not be taken (not when the pointer was cancelled)
      if (!cancelled && !this.locked() && this.dragMoved < 6 && performance.now() - this.dragStart < 350 && !this.deps.panel()) {
        for (const a of this.mouseActions(e.button)) {
          this.router.press(a);
          this.router.release(a);
        }
      }
      return;
    }
    for (const a of this.mouseActions(e.button)) this.router.release(a);
  }

  private onWheel(e: WheelEvent): void {
    if (this.deps.panel()) return;
    e.preventDefault();
    const now = performance.now();
    if (now - this.lastWheel < 110) return; // trackpads send dozens per swipe
    this.lastWheel = now;
    for (const a of this.actionsFor(e.deltaY < 0 ? 'WheelUp' : 'WheelDown')) this.router.press(a);
  }

  private onLockChange(): void {
    if (this.locked()) return;
    this.lastLockLoss = performance.now();
    this.router.releaseAll();
    // Esc (or alt-tab) while playing: show the pause menu so the cursor has something to click
    if (!this.deps.panel() && this.mode === 'kbm') this.deps.command({ type: 'openPanel', panel: 'pause' });
  }

  private pollPad(): void {
    const now = performance.now();
    const dt = Math.min(0.1, (now - this.lastPoll) / 1000);
    this.lastPoll = now;
    const pad = typeof navigator !== 'undefined' && navigator.getGamepads ? pickPad(navigator.getGamepads()) : null;
    if (!pad) {
      this.router.setAnalogMove(0, 0);
      if (this.padHeld.size) { // disconnected while holding something: cancel it, a fresh controller starts clean
        for (const a of [...this.padHeld]) this.router.release(a);
        this.padHeld.clear();
        this.padPrev = [];
      }
      return;
    }
    if (padCapture.on) {
      this.router.setAnalogMove(0, 0);
      return;
    }
    const f = readPad(pad, this.padPrev, dt, this.padStick, this.padTable);
    if (f.active && this.mode !== 'pad') this.setMode('pad');
    if (this.mode !== 'pad') return;
    if (f.pausePressed) this.deps.command({ type: 'openPanel', panel: this.deps.panel() ? null : 'pause' });
    const panel = this.deps.panel();
    if (panel) {
      // a window is open: the pad drives its buttons instead of the hero
      if (panel !== this.navPanel) {
        this.navPanel = panel;
        this.nav.reset();
      }
      const dirs: Record<number, Dir> = { 12: 'up', 13: 'down', 14: 'left', 15: 'right' };
      for (const e of f.edges) {
        if (dirs[e]) this.nav.move(dirs[e]!);
        else if (e === 0) this.nav.activate();
        else if (e === 1 && !this.nav.close()) this.deps.command({ type: 'openPanel', panel: null });
        else if (e === 8) {
          // Back / Share toggles the bag: close whatever is open
          this.deps.command({ type: 'openPanel', panel: null });
        }
      }
      if (f.stickDir) this.nav.move(f.stickDir);
      for (const a of f.released) if (this.padHeld.delete(a)) this.router.release(a); // let go of LT/RT etc. even while a window owns the pad
      this.router.setAnalogMove(0, 0);
      return;
    }
    this.navPanel = null;
    for (const a of f.pressed) { this.padHeld.add(a); this.router.press(a); }
    for (const a of f.released) { this.padHeld.delete(a); this.router.release(a); }
    this.router.setAnalogMove(f.moveX, f.moveZ);
    this.state.lookDx += f.lookDx;
    this.state.lookDy += f.lookDy;
  }

  sample(): void {
    this.pollPad();
    // a window opened while the mouse is locked: hand the cursor back so it can be clicked
    if (this.deps.panel() && this.locked()) document.exitPointerLock();
    this.router.update();
  }
}
