/**
 * LIVEOPS S-45da20b: a phone keeps the game open for days (iPhone home-screen app), so it can run an old build long after
 * a deploy. Here the page asks the site whether its own page changed: a `HEAD` of the page URL (the service worker only
 * handles GET, so HEAD always reaches the network) at boot = the baseline, then at most every CHECK_EVERY_MS while the game
 * is visible. A new ETag (or Last-Modified) means a new deploy → one toast per new build: «update ready, it starts when you
 * reopen the game». Never reloads by itself (a family world must not jump mid-play). Not the server's /health commit:
 * the room server deploys on its own schedule, so that differs without any page update waiting.
 */
export const CHECK_EVERY_MS = 30 * 60 * 1000;
export const UPDATE_KEY = 'liveops.update_ready';

/** The version tag of a page response: ETag first, else Last-Modified; null when the host sends neither. */
export function pageTag(h: { get(name: string): string | null }): string | null {
  return h.get('etag') || h.get('last-modified') || null;
}

/** True when a different build is waiting: both tags known and different. */
export const updateWaiting = (base: string | null, now: string | null): boolean => !!base && !!now && base !== now;

type Opts = {
  fetchHead: () => Promise<{ ok: boolean; headers: { get(name: string): string | null } }>;
  toast: (key: string) => void;
  now?: () => number;
  doc?: Document;
};

/** Starts the watch. Returns `check(force)` (the e2e and the visibility handler use it). */
export function watchUpdateReady(o: Opts): (force?: boolean) => Promise<void> {
  const now = o.now ?? (() => Date.now());
  const doc = o.doc ?? document;
  let base: string | null = null;
  let told: string | null = null;
  let last = -Infinity;
  let busy = false;
  const check = async (force = false) => {
    if (busy || (!force && (doc.hidden || now() - last < CHECK_EVERY_MS))) return;
    busy = true;
    last = now();
    try {
      const r = await o.fetchHead();
      const tag = r.ok ? pageTag(r.headers) : null;
      if (!base) base = tag;
      else if (updateWaiting(base, tag) && tag !== told) {
        told = tag;
        o.toast(UPDATE_KEY);
      }
    } catch {
      /* offline: try again later */
    } finally {
      busy = false;
    }
  };
  void check(true);
  doc.addEventListener('visibilitychange', () => void check());
  setInterval(() => void check(), CHECK_EVERY_MS);
  return check;
}

/** The real page HEAD (no cache, the page's own URL without the query). */
export function headOfPage(loc: Location = location): () => Promise<Response> {
  return () => fetch(loc.origin + loc.pathname, { method: 'HEAD', cache: 'no-store' });
}
