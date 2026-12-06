/**
 * PC input — "Keyboard and gamepad" screen: every action with two rebindable slots (click, then press the new key,
 * mouse button 2/3 or turn the wheel), Esc cancels, Backspace clears, a key that another action owned moves here and
 * says so. Saves to localStorage and tells DesktopInput through the 'tf-bindings-changed' window event.
 */
import { t } from '../i18n';
import { padCapture } from './pad-nav.ts';
import {
  ACTIONS,
  PAD_BUTTONS,
  PAD_PAUSE_BUTTON,
  codeLabel,
  loadPad,
  rebindPad,
  savePad,
  defaultBindings,
  loadBindings,
  rebind,
  saveBindings,
  type ActionId,
  type Slot,
} from './bindings.ts';

const PAD_NAMES: Record<number, string> = {
  0: 'A',
  1: 'B',
  2: 'X',
  3: 'Y',
  4: 'LB',
  5: 'RB',
  6: 'LT',
  7: 'RT',
  8: 'Back',
  10: 'L3',
  11: 'R3',
  12: '↑',
  13: '↓',
  14: '←',
  15: '→',
};

function esc(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
}

export function mountKeysPanel(host: HTMLElement, onBack: () => void): void {
  let b = loadBindings();
  let pt = loadPad();
  let padListen: ActionId | null = null;
  let padTimer = 0;
  let listening: { action: ActionId; slot: Slot } | null = null;
  let note = '';
  let stopListen: (() => void) | null = null;

  const commit = (next: typeof b) => {
    b = next;
    saveBindings(b);
    window.dispatchEvent(new CustomEvent('tf-bindings-changed'));
  };

  function render() {
    const rows = ACTIONS.map((a) => {
      const cells = ([0, 1] as const)
        .map((s) => {
          const on = listening?.action === a && listening.slot === s;
          return `<button type="button" class="kp-key${on ? ' kp-on' : ''}" data-a="${a}" data-s="${s}" aria-label="${esc(t('keys.slot' + (s + 1)))}">${on ? esc(t('keys.press')) : esc(codeLabel(b.keys[a][s]))}</button>`;
        })
        .join('');
      return `<div class="kp-row"><span class="kp-name">${esc(t('keys.act.' + a))}</span>${cells}</div>`;
    }).join('');
    const pad = (Object.keys(PAD_BUTTONS) as ActionId[])
      .map((a) => {
        const on = padListen === a;
        return `<button type="button" class="kp-padkey${on ? ' kp-on' : ''}" data-pa="${a}"><b>${esc(on ? t('keys.padpress') : PAD_NAMES[pt[a] ?? PAD_BUTTONS[a]!] ?? '?')}</b> ${esc(t('keys.act.' + a))}</button>`;
      })
      .join('');
    host.innerHTML = `<h3>${esc(t('keys.title'))}</h3>
      <p class="kp-hint">${esc(t('keys.hint'))}</p>
      ${note ? `<p class="kp-note" role="status">${esc(note)}</p>` : ''}
      <div class="kp-grid">${rows}</div>
      <h4>${esc(t('keys.pad'))}</h4>
      <p class="kp-hint">${esc(t('keys.pad_move'))} · ${esc(t('keys.pad_start'))}</p>
      <div class="kp-padgrid">${pad}</div>
      <div class="kp-foot"><button type="button" id="kpReset">${esc(t('keys.reset'))}</button><button type="button" id="kpBack">${esc(t('keys.back'))}</button></div>`;
    host.querySelectorAll<HTMLElement>('.kp-key').forEach((el) =>
      el.addEventListener('click', () => begin(el.dataset.a as ActionId, Number(el.dataset.s) as Slot)),
    );
    host.querySelectorAll<HTMLElement>('.kp-padkey').forEach((el) =>
      el.addEventListener('click', () => beginPad(el.dataset.pa as ActionId)),
    );
    host.querySelector('#kpReset')?.addEventListener('click', () => {
      cancel();
      note = '';
      pt = { ...PAD_BUTTONS };
      savePad(pt);
      commit(defaultBindings());
      render();
    });
    host.querySelector('#kpBack')?.addEventListener('click', () => {
      cancel();
      onBack();
    });
  }

  function cancel() {
    if (padTimer) window.clearInterval(padTimer);
    padTimer = 0;
    padListen = null;
    padCapture.on = false;
    stopListen?.();
    stopListen = null;
    listening = null;
  }

  function assign(code: string | null) {
    if (!listening) return;
    const { action, slot } = listening;
    cancel();
    const r = rebind(b, action, slot, code);
    if (!r.ok) note = r.reason === 'reserved' ? t('keys.reserved') : '';
    else {
      note = r.displaced ? t('keys.taken').replace('{key}', codeLabel(code)).replace('{action}', t('keys.act.' + r.displaced)) : '';
      commit(r.bindings);
    }
    render();
  }

  /** Wait for the next gamepad button press (buttons already held when listening starts are ignored). Start cancels. */
  function beginPad(action: ActionId) {
    cancel();
    padListen = action;
    padCapture.on = true;
    note = '';
    render();
    const held = new Set<number>();
    const read = (): readonly (Gamepad | null)[] => (navigator.getGamepads ? Array.from(navigator.getGamepads()) : []);
    for (const g of read()) g?.buttons.forEach((bt, i) => bt.pressed && held.add(i));
    padTimer = window.setInterval(() => {
      for (const g of read()) {
        if (!g) continue;
        for (let i = 0; i < Math.min(16, g.buttons.length); i++) {
          const down = g.buttons[i]!.pressed;
          if (!down) held.delete(i);
          else if (!held.has(i)) {
            if (i === PAD_PAUSE_BUTTON) {
              cancel();
              render();
              return;
            }
            const r = rebindPad(pt, action, i);
            cancel();
            if (r.ok) {
              pt = r.table;
              savePad(pt);
              note = r.swapped ? t('keys.padswap').replace('{action}', t('keys.act.' + r.swapped)) : '';
              window.dispatchEvent(new CustomEvent('tf-bindings-changed'));
            }
            render();
            return;
          }
        }
      }
    }, 40);
  }

  function begin(action: ActionId, slot: Slot) {
    cancel();
    listening = { action, slot };
    note = '';
    render();
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.code === 'Escape') {
        cancel();
        render();
        return;
      }
      if (e.code === 'Backspace' || e.code === 'Delete') return assign(null);
      assign(e.code);
    };
    const onMouse = (e: MouseEvent) => {
      if ((e.target as HTMLElement | null)?.closest?.('.kp-key')) return; // the click that started listening
      if (e.button === 0) return; // the left button stays free for the interface
      e.preventDefault();
      e.stopImmediatePropagation();
      assign('Mouse' + e.button);
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      assign(e.deltaY < 0 ? 'WheelUp' : 'WheelDown');
    };
    const noMenu = (e: Event) => e.preventDefault();
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('mousedown', onMouse, true);
    window.addEventListener('wheel', onWheel, { capture: true, passive: false });
    window.addEventListener('contextmenu', noMenu, true);
    stopListen = () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('mousedown', onMouse, true);
      window.removeEventListener('wheel', onWheel, true);
      window.removeEventListener('contextmenu', noMenu, true);
    };
  }

  render();
}
