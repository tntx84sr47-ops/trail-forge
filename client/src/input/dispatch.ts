/**
 * PC input — turns "action pressed / released" (from keyboard, mouse or gamepad) into game commands and ControlState
 * flags. No DOM, no three: unit-tested with fake deps (tests/lead-pc-dispatch.test.ts).
 *
 * Rules: while any panel is open only the panel toggles work (so W/A/S/D never walk the hero behind a window and a
 * number key never swaps the hotbar under a dialog); movement keys are released the moment a panel opens.
 */
import type { GameCommand, PanelId } from '../../../shared/types.ts';
import type { ActionId } from './bindings.ts';
import type { ControlState } from './controls.ts';

export interface RouterDeps {
  command(c: GameCommand): void;
  panel(): PanelId | null;
  hotbarIndex(): number;
  hotbarCount(): number;
  mounted(): boolean;
  aiming(): boolean;
  /** While riding, D-pad left/right change the pace instead of opening a window. Return false to keep the normal key. */
  ridePad?(dir: -1 | 1): boolean;
}

const PANEL_TOGGLE: Partial<Record<ActionId, PanelId>> = {
  inventory: 'inventory',
  craft: 'craft',
  journal: 'journal',
  skills: 'skills',
  market: 'market',
  build: 'build',
};

const HOTBAR: Partial<Record<ActionId, number>> = { hotbar1: 0, hotbar2: 1, hotbar3: 2, hotbar4: 3, hotbar5: 4, hotbar6: 5 };

/** Panels that must not be closed by a toggle key because they are modal flows. */
const MODAL: ReadonlySet<PanelId> = new Set<PanelId>(['menu', 'dialog', 'pause']);

export class ActionRouter {
  readonly held = new Set<ActionId>();
  private analogX = 0;
  private analogZ = 0;
  private fireOnAimRelease = false;
  private firedThisAim = false;

  private readonly state: ControlState;
  private readonly deps: RouterDeps;

  constructor(state: ControlState, deps: RouterDeps) {
    this.state = state;
    this.deps = deps;
  }

  /** Analog move from a gamepad stick (already deadzoned). Keys win when any is held. */
  setAnalogMove(x: number, z: number): void {
    this.analogX = x;
    this.analogZ = z;
  }

  press(a: ActionId, opts: { fireOnRelease?: boolean } = {}): void {
    if ((a === 'journal' || a === 'build') && !this.deps.panel() && this.deps.mounted() && this.deps.ridePad?.(a === 'build' ? 1 : -1)) {
      return; // ==== GROK ==== D-pad changes the pace
    }
    const panel = this.deps.panel();
    const toggle = PANEL_TOGGLE[a];
    if (toggle) {
      if (panel && MODAL.has(panel)) return;
      if (panel === toggle) this.deps.command({ type: 'openPanel', panel: null });
      else {
        this.deps.command({ type: 'openPanel', panel: toggle });
        if (a === 'build') this.deps.command({ type: 'buildSelect', id: 'foundation' } as GameCommand);
      }
      return;
    }
    if (panel) return;

    const slot = HOTBAR[a];
    if (slot !== undefined) {
      this.deps.command({ type: 'hotbar', slot });
      return;
    }
    switch (a) {
      case 'hotbarPrev':
      case 'hotbarNext': {
        const n = Math.max(1, this.deps.hotbarCount());
        const step = a === 'hotbarNext' ? 1 : -1;
        this.deps.command({ type: 'hotbar', slot: (this.deps.hotbarIndex() + step + n) % n });
        return;
      }
      case 'jump':
        this.state.jump = true;
        return;
      case 'interact':
        this.state.action = true;
        return;
      case 'view':
        this.state.toggleView = true;
        return;
      case 'carry':
        this.state.swapChar = true;
        return;
      case 'mount':
        this.deps.command({ type: this.deps.mounted() ? 'dismount' : 'mount' });
        return;
      case 'aim':
        if (this.held.has('aim')) return; // key repeat
        this.held.add('aim');
        this.fireOnAimRelease = !!opts.fireOnRelease;
        this.firedThisAim = false;
        this.deps.command({ type: 'aim', on: true });
        return;
      case 'primary':
        if (this.deps.aiming()) {
          this.firedThisAim = true;
          this.deps.command({ type: 'fire' });
        } else this.held.add('primary');
        return;
      default:
        this.held.add(a); // movement, sprint, crouch
    }
  }

  release(a: ActionId): void {
    const was = this.held.delete(a);
    if (a === 'aim' && was) {
      if (this.fireOnAimRelease && !this.firedThisAim && !this.deps.panel()) this.deps.command({ type: 'fire' }); // ==== COMBAT ==== S-9c30e9f loose while still aiming (bow / sling need it); never behind a window
      this.deps.command({ type: 'aim', on: false });
      this.fireOnAimRelease = false;
    }
  }

  /** Involuntary cancel (window blur, lost mouse lock, pad disconnect): let go of everything WITHOUT the fire-on-release shot
   *  (INPUT-06: a cancelled aim is not the player letting go of F). */
  releaseAll(): void {
    this.fireOnAimRelease = false;
    for (const a of [...this.held]) this.release(a);
    this.analogX = this.analogZ = 0;
  }

  /** Once per frame, before main.ts reads ControlState. */
  update(): void {
    if (this.deps.panel()) {
      // a window opened: let go of everything that moves or acts
      for (const a of [...this.held]) if (a !== 'aim') this.held.delete(a);
      this.state.moveX = this.state.moveZ = 0;
      return;
    }
    const h = this.held;
    let kx = (h.has('right') ? 1 : 0) - (h.has('left') ? 1 : 0);
    let kz = (h.has('forward') ? 1 : 0) - (h.has('back') ? 1 : 0);
    if (kx || kz) {
      const len = Math.hypot(kx, kz);
      kx /= len;
      kz /= len;
      this.state.moveX = kx;
      this.state.moveZ = kz;
    } else {
      this.state.moveX = this.analogX;
      this.state.moveZ = this.analogZ;
    }
    if (h.has('sprint')) this.state.sprint = true;
    if (h.has('crouch')) this.state.crouch = true;
    if (h.has('primary') && !this.deps.aiming()) this.state.action = true;
  }
}
