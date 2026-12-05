/**
 * G121: toast log for RU/EN gates (WORLD ask). Observes HUD + panel toasts; exposes
 * `window.__tfToastLog` for e2e without touching Lead's pushToast.
 */
import { t } from '../../i18n';

export type ToastLogEntry = { t: number; text: string; src: string };

export interface ToastLogApi {
  entries: ToastLogEntry[];
  clear(): void;
  /** Resolve a toast.* key through live i18n (no flash). Placeholders stay as {x}. */
  preview(key: string): string;
}

declare global {
  interface Window {
    __tfToastLog?: ToastLogApi;
  }
}

export function mountToastLog(root: HTMLElement): { update(): void } {
  const entries: ToastLogEntry[] = [];
  const seen = new WeakMap<Element, string>();

  const push = (el: Element, src: string) => {
    const html = el as HTMLElement;
    if (html.hidden) return;
    const text = (html.innerText || html.textContent || '').trim();
    if (!text || text.length < 2) return;
    if (seen.get(el) === text) return;
    seen.set(el, text);
    const last = entries[entries.length - 1];
    if (last && last.text === text && Date.now() - last.t < 400) return;
    entries.push({ t: Date.now(), text, src });
    if (entries.length > 200) entries.splice(0, entries.length - 200);
  };

  const watch = (el: Element | null, src: string) => {
    if (!el) return;
    const mo = new MutationObserver(() => push(el, src));
    mo.observe(el, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class'] });
    push(el, src);
  };

  watch(root.querySelector('#toast'), 'hud');
  watch(root.querySelector('#toastStack'), 'stack');
  watch(document.getElementById('pn-toast'), 'panel');

  const bodyMo = new MutationObserver(() => {
    const pn = document.getElementById('pn-toast');
    if (pn && !seen.has(pn)) watch(pn, 'panel');
  });
  bodyMo.observe(document.body, { childList: true });

  const api: ToastLogApi = {
    entries,
    clear() {
      entries.length = 0;
    },
    preview(key) {
      return t(key);
    },
  };
  window.__tfToastLog = api;

  return {
    update() {
      const toast = root.querySelector('#toast');
      if (toast) push(toast, 'hud');
      const stack = root.querySelector('#toastStack');
      if (stack) push(stack, 'stack');
      const pn = document.getElementById('pn-toast');
      if (pn) push(pn, 'panel');
    },
  };
}
