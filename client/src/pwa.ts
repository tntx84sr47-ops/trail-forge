import { t } from './i18n';
import { shouldShowInstallHint, isIosSafari } from './pwa-logic';

const HINT_KEY = 'tf.pwa.hintAt';
const INSTALLED_KEY = 'tf.pwa.installed';
/** How long the install hint stays (it also goes the moment a panel or dialog opens). */
export const HINT_SHOW_MS = 14_000;
function isStandalone(): boolean {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}

export function registerServiceWorker(sha: string): void {
  if (!('serviceWorker' in navigator)) return;
  if (!import.meta.env.PROD || new URLSearchParams(location.search).has('nosw')) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`./sw.js?v=${encodeURIComponent(sha)}`).catch(() => undefined);
  });
}

export function mountInstallHint(opts: { force?: boolean; busy?: () => boolean } = {}): void {
  const standalone = isStandalone();
  if (standalone) localStorage.setItem(INSTALLED_KEY, '1');
  window.addEventListener('appinstalled', () => localStorage.setItem(INSTALLED_KEY, '1'));

  let deferred: InstallPromptEvent | null = null;
  const ios = isIosSafari(navigator.userAgent, navigator.platform, navigator.maxTouchPoints);
  const show = () => {
    const last = Number(localStorage.getItem(HINT_KEY)) || null;
    const ok =
      opts.force ||
      shouldShowInstallHint({
        now: Date.now(),
        lastShownAt: last,
        installed: localStorage.getItem(INSTALLED_KEY) === '1',
        standalone,
        canInstall: ios || !!deferred,
      });
    if (!ok || document.getElementById('pwaHint')) return;
    if (opts.busy?.()) {
      window.setTimeout(show, 4_000);
      return;
    }
    localStorage.setItem(HINT_KEY, String(Date.now()));
    const el = document.createElement('div');
    el.id = 'pwaHint';
    el.className = 'pwa-hint';
    el.innerHTML = `<span>${ios || !deferred ? t('pwa.hint_ios') : t('pwa.hint_install')}</span><button type="button" aria-label="${t('pwa.close')}">✕</button>`;
    el.querySelector('button')!.addEventListener('click', (e) => {
      e.stopPropagation();
      el.remove();
    });
    el.addEventListener('click', () => {
      if (deferred) void deferred.prompt();
    });
    document.body.appendChild(el);
    // ==== LIVEOPS ==== S-7c0911d: checked every frame (was a 300 ms poll) so a panel / story dialog opening hides the hint
    // in the same frame — it never sits on the dialog's Skip buttons. busy() is a few property reads.
    const started = Date.now();
    const watch = () => {
      if (!el.isConnected) return;
      if (opts.busy?.() || Date.now() - started > HINT_SHOW_MS) return void el.remove();
      requestAnimationFrame(watch);
    };
    requestAnimationFrame(watch);
  };
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as InstallPromptEvent;
  });
  window.setTimeout(show, opts.force ? 600 : 25_000);
}
