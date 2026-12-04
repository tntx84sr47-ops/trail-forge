import { t } from './i18n';
import { shouldShowInstallHint, isIosSafari } from './pwa-logic';

const HINT_KEY = 'tf.pwa.hintAt';
const INSTALLED_KEY = 'tf.pwa.installed';
function isStandalone(): boolean {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}

/**
 * P1 stage 3: service worker (client/public/sw.js) — offline start, the whole world cached in the background once the
 * start scene is in, updates that download only changed files, and a "new version" plaque instead of a forced reload.
 */
/** run once the page has loaded — also when the main module finishes after the `load` event already fired */
function afterLoad(fn: () => void): void {
  if (document.readyState === 'complete') fn();
  else window.addEventListener('load', fn, { once: true });
}

export function registerServiceWorker(sha: string): void {
  if (!('serviceWorker' in navigator)) return;
  if (!import.meta.env.PROD || new URLSearchParams(location.search).has('nosw')) return;
  const sw = navigator.serviceWorker;
  let reloading = false;
  let silent = false;
  // P2.4: on the first visit there is no controller yet — the first worker's clients.claim() fires controllerchange
  // too, and that is not an update: reloading there restarted the game ~20 s into the first session.
  let claimed = !!sw.controller;
  sw.addEventListener('controllerchange', () => {
    if (!claimed) return void (claimed = true);
    // the new worker took over after "Update" — load the new game once; a page that is already new just continues
    if (silent || reloading) return;
    reloading = true;
    location.reload();
  });
  // registered once the start scene is in (or after 20 s): its install must not compete with the first load
  const whenStarted = (go: () => void) => {
    const t0 = performance.now();
    const tick = () => {
      const ready = (window as unknown as { __tfLoad?: { coreReady?: boolean } }).__tfLoad?.coreReady;
      if (ready || performance.now() - t0 > 20_000) go();
      else window.setTimeout(tick, 500);
    };
    tick();
  };
  afterLoad(() => whenStarted(() => {
    sw.register(`./sw.js?v=${encodeURIComponent(sha)}`)
      .then((reg) => {
        const waitingFor = (w: ServiceWorker | null) => {
          if (!w || !sw.controller) return;
          // a waiting worker of THIS page's build: the page is already new (it came from the network) — switch quietly
          if (new URL(w.scriptURL).searchParams.get('v') === sha) {
            silent = true;
            w.postMessage({ type: 'skip' });
          } else showUpdate(() => w.postMessage({ type: 'skip' }));
        };
        const track = (w: ServiceWorker | null) =>
          w?.addEventListener('statechange', () => {
            if (w.state === 'installed') waitingFor(w);
          });
        waitingFor(reg.waiting);
        track(reg.installing); // an update may already be installing when register() resolves
        reg.addEventListener('updatefound', () => track(reg.installing));
        warmWhenReady(reg);
      })
      .catch(() => undefined);
  }));
  afterLoad(() => watchVersion(sha));
}

/** After the start scene is in (window.__tfLoad.coreReady) and 5 quiet seconds, ask the worker to cache the world. */
function warmWhenReady(reg: ServiceWorkerRegistration): void {
  const t0 = performance.now();
  const tick = () => {
    const ready = (window as unknown as { __tfLoad?: { coreReady?: boolean } }).__tfLoad?.coreReady;
    // also wait for the worker to be active: on the first visit it is still installing the shell
    if ((!ready || !reg.active) && performance.now() - t0 < 120_000) return void window.setTimeout(tick, 1000);
    window.setTimeout(() => reg.active?.postMessage({ type: 'warm' }), 5000);
  };
  tick();
  navigator.serviceWorker.addEventListener('message', (e) => {
    if ((e.data as { type?: string })?.type === 'warmed') (window as unknown as { __tfWarmed?: number }).__tfWarmed = (e.data as { fetched: number }).fetched;
  });
}

/**
 * A Home Screen app is resumed, not reloaded, for days. When it comes back to the front (at most every 10 minutes)
 * compare version.json with this build; a different one shows the plaque. Tapping it reloads into the new version.
 */
function watchVersion(sha: string): void {
  let last = 0;
  const check = () => {
    if (document.visibilityState !== 'visible' || Date.now() - last < 600_000) return;
    last = Date.now();
    fetch('./version.json', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((v: { sha?: string } | null) => {
        if (v?.sha && v.sha !== sha) showUpdate(reloadFresh);
      })
      .catch(() => undefined);
  };
  document.addEventListener('visibilitychange', check);
  window.setTimeout(check, 5_000);
  // scripts/check-offline.mjs: check now, without the 10-minute throttle
  (window as unknown as { __tfCheckVersion?: () => void }).__tfCheckVersion = () => {
    last = 0;
    check();
  };
}

/** The worker serves the cached page: ask it to fetch the new one first, then reload (at most 4 s of waiting). */
function reloadFresh(): void {
  const ctl = navigator.serviceWorker.controller;
  if (!ctl) return location.reload();
  const done = () => location.reload();
  navigator.serviceWorker.addEventListener('message', (e) => (e.data as { type?: string })?.type === 'refreshed' && done());
  ctl.postMessage({ type: 'refresh' });
  window.setTimeout(done, 4000);
}

function showUpdate(apply: () => void): void {
  if (document.getElementById('pwaUpdate')) return;
  const el = document.createElement('div');
  el.id = 'pwaUpdate';
  el.className = 'pwa-hint pwa-update';
  el.innerHTML = `<span>${t('pwa.update')}</span><button type="button" class="pwa-update-go">${t('pwa.update_go')}</button><button type="button" aria-label="${t('pwa.close')}">✕</button>`;
  const btns = el.querySelectorAll('button');
  const go = btns[0];
  const close = btns[1];
  go!.addEventListener('click', (e) => {
    e.stopPropagation();
    go!.disabled = true;
    apply();
    window.setTimeout(() => location.reload(), 6000); // safety net
  });
  close!.addEventListener('click', (e) => {
    e.stopPropagation();
    el.remove();
  });
  document.body.appendChild(el);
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
    const started = Date.now();
    const watch = window.setInterval(() => {
      if (!el.isConnected) return window.clearInterval(watch);
      if (opts.busy?.() || Date.now() - started > 14_000) {
        el.remove();
        window.clearInterval(watch);
      }
    }, 300);
  };
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as InstallPromptEvent;
  });
  window.setTimeout(show, opts.force ? 600 : 25_000);
}
