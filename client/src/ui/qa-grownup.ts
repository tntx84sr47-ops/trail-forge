/**
 * QA-INBOX-2 (LIVEOPS): the grown-up step in front of «Send to the studio» for a child or toddler profile
 * (rules: shared/report-gate.ts). Draws into a host element (the QA window's output line, or the Pause > Report panel)
 * and resolves true once a grown-up confirmed (PIN, or a 1.5 s hold), false on Cancel.
 */
import { HOLD_MS, gatePinOk, holdPassed, reportGate, type DeviceKind, type GateMode } from '@shared/report-gate.ts';
import { getLocale } from '../i18n';

const T = {
  title: ['Нужен взрослый', 'A grown-up is needed'],
  pinAsk: ['Отчёт уходит в студию. Взрослый, введи PIN:', 'The report goes to the studio. Grown-up, enter the PIN:'],
  holdAsk: ['Отчёт уходит в студию. Взрослый, удерживай кнопку 1,5 с:', 'The report goes to the studio. Grown-up, hold the button for 1.5 s:'],
  hold: ['Удерживай — отправить', 'Hold to send'],
  ok: ['Отправить', 'Send'],
  cancel: ['Отмена', 'Cancel'],
  bad: ['PIN не подошёл', 'Wrong PIN'],
} as const;
const tr = (k: keyof typeof T) => T[k][getLocale() === 'ru' ? 0 : 1];
const BTN = 'min-height:44px;padding:0 14px;border-radius:10px;border:1px solid #678;background:#232d31;color:inherit;font:700 14px system-ui;touch-action:none';

/** The device profile kind (start screen book, tf.profiles.v1); undefined when there is none (tests, old links). */
export function activeKind(): DeviceKind {
  try {
    const b = JSON.parse(localStorage.getItem('tf.profiles.v1') ?? 'null') as { list?: { id: string; kind?: string }[]; active?: string | null } | null;
    const k = b?.list?.find((p) => p.id === b.active)?.kind;
    return k === 'adult' || k === 'child' || k === 'toddler' || k === 'guest' ? k : undefined;
  } catch {
    return undefined;
  }
}

export function gateFor(parental: { profile: 'child' | 'adult'; pinHash: string } | undefined): GateMode {
  return reportGate(parental, activeKind());
}

/** Ask a grown-up inside `host`. Resolves true (go) or false (cancel). Mode 'none' resolves true at once. */
export function askGrownUp(host: HTMLElement, mode: GateMode, pinHash: string): Promise<boolean> {
  if (mode === 'none') return Promise.resolve(true);
  return new Promise((resolve) => {
    const box = document.createElement('div');
    box.dataset.gateMode = mode;
    box.style.cssText = 'display:flex;flex-direction:column;gap:6px;padding:8px;border:1px solid #f3d27a;border-radius:10px;background:#2a2614;color:#f3e6b4';
    box.innerHTML = `<b>👪 ${tr('title')}</b><div>${mode === 'pin' ? tr('pinAsk') : tr('holdAsk')}</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
        ${mode === 'pin' ? `<input data-gate="pin" type="password" inputmode="numeric" autocomplete="off" maxlength="8" style="width:120px;min-height:40px;border-radius:8px;border:1px solid #876;background:#10171a;color:#fff;padding:0 8px;font:18px system-ui"><button type="button" data-gate="ok" style="${BTN};background:#2f6fb0;border:0;color:#fff">${tr('ok')}</button>` : `<button type="button" data-gate="hold" style="${BTN};flex:1;position:relative;overflow:hidden;background:#2f6fb0;border:0;color:#fff"><span data-gate="fill" style="position:absolute;left:0;top:0;bottom:0;width:0;background:rgba(255,255,255,.3)"></span><span style="position:relative">${tr('hold')}</span></button>`}
        <button type="button" data-gate="cancel" style="${BTN}">${tr('cancel')}</button>
      </div><div data-gate="msg" style="min-height:16px;color:#ffb4a0"></div>`;
    host.replaceChildren(box);
    // At 956x440 the QA window scrolls: bring the whole step into view (the owner found nothing to tap otherwise).
    requestAnimationFrame(() => box.scrollIntoView({ block: 'center' }));
    let settled = false;
    const end = (v: boolean) => {
      if (settled) return;
      settled = true;
      box.remove();
      resolve(v);
    };
    // Clicks on the gate must not reach the QA window's own click handler (it would treat them as its buttons).
    box.addEventListener('click', (e) => e.stopPropagation());
    box.querySelector('[data-gate="cancel"]')!.addEventListener('click', () => end(false));
    if (mode === 'pin') {
      const input = box.querySelector('[data-gate="pin"]') as HTMLInputElement;
      const ok = () => (gatePinOk(pinHash, input.value) ? end(true) : ((box.querySelector('[data-gate="msg"]') as HTMLElement).textContent = tr('bad')));
      box.querySelector('[data-gate="ok"]')!.addEventListener('click', ok);
      input.addEventListener('keydown', (e) => e.key === 'Enter' && ok());
      requestAnimationFrame(() => input.focus({ preventScroll: true }));
      return;
    }
    const btn = box.querySelector('[data-gate="hold"]') as HTMLElement;
    const fill = box.querySelector('[data-gate="fill"]') as HTMLElement;
    let downAt = 0;
    let raf = 0;
    const stop = () => {
      downAt = 0;
      cancelAnimationFrame(raf);
      fill.style.width = '0';
    };
    const step = () => {
      if (!downAt) return;
      const now = performance.now();
      fill.style.width = `${Math.min(1, (now - downAt) / HOLD_MS) * 100}%`;
      if (holdPassed(downAt, now)) {
        stop();
        end(true);
      } else raf = requestAnimationFrame(step);
    };
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      downAt = performance.now();
      raf = requestAnimationFrame(step);
    });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave'] as const) btn.addEventListener(ev, stop);
  });
}
