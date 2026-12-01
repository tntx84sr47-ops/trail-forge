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

export class DesktopInput {
  private keys = new Set<string>();
  private dragging = false;
  private lastX = 0;
  private lastY = 0;
  private state: ControlState;

  constructor(canvas: HTMLElement, state: ControlState) {
    this.state = state;
    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code);
      if (e.code === 'Space') {
        e.preventDefault();
        this.state.jump = true;
      }
      if (e.code === 'KeyV') this.state.toggleView = true;
      if (e.code === 'KeyQ') this.state.swapChar = true;
      if (e.code === 'KeyE') this.state.action = true;
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));

    canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      this.dragging = true;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      this.state.lookDx += (e.clientX - this.lastX) * 0.005;
      this.state.lookDy += (e.clientY - this.lastY) * 0.005;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
    });
    const end = (e: PointerEvent) => {
      this.dragging = false;
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
    };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
  }

  sample(): void {
    const f = (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
      (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
    const r = (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
      (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);
    // Desktop contributes when stick idle
    if (Math.abs(this.state.moveX) < 0.05 && Math.abs(this.state.moveZ) < 0.05) {
      this.state.moveX = r;
      this.state.moveZ = f;
    }
    this.state.sprint = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.state.sprint;
    this.state.crouch = this.keys.has('KeyC') || this.state.crouch;
  }
}
