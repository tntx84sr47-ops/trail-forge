/* Trail Frontier service worker (P1 stage 3): offline play and cheap updates.
   - The version comes from the registration URL (?v=<build sha>): one cache per version, `tf-<sha>`.
   - precache.json (written by client/scripts/build-assets.mjs) lists every file with a content hash and a group:
       s = shell (cached at install: the game starts offline), g = game world (fetched in the background when the page
       says the start scene is in), x = extra (cached when first used).
   - Install copies every file whose hash did not change from the previous version's cache, so an update downloads
     only what changed. The previous cache stays until the new worker takes over.
   - First install takes over at once; an update waits until the page asks (the "new version" plaque) or every tab
     is closed, so a running game is never switched under the player. */
const VERSION = new URL(self.location.href).searchParams.get('v') || 'dev';
const CACHE = `tf-${VERSION}`;
const LIST = './precache.json';
const NEVER = ['/coop', '/tf/', '/api/', '/socket'];

const scope = () => self.registration.scope;
const abs = (rel) => new URL(rel, scope()).href;
let listP = null;
/** background fills step aside while a page is starting (a navigation pauses them for 15 s) */
let pauseUntil = 0;
const yieldToPage = async () => {
  while (Date.now() < pauseUntil) await new Promise((r) => setTimeout(r, 500));
};
let cacheP = null;
const open = () => (cacheP ??= caches.open(CACHE));

/** precache.json of this version: from our cache, else the network (stored for the next update's copy step). */
function list() {
  return (listP ??= caches
    .open(CACHE)
    .then((c) => c.match(abs(LIST)))
    .then((hit) => hit || fetch(abs(LIST), { cache: 'no-cache' }).then((r) => (r.ok ? caches.open(CACHE).then((c) => c.put(abs(LIST), r.clone())).then(() => r) : Promise.reject(new Error('precache.json')))))
    .then((r) => r.json())
    .then((j) => j.files || {})
    .catch(() => {
      listP = null;
      return {};
    }));
}

/** One file into the cache, only if the whole body arrived: status ok AND its length equals precache.json's
 *  (a cut connection can end a 200 early). Two tries. true = cached. */
async function fetchOne(cache, rel, size) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(abs(rel), { cache: 'no-cache' });
      if (!res.ok) continue;
      const buf = await res.arrayBuffer();
      if (typeof size === 'number' && buf.byteLength !== size) continue;
      const headers = new Headers(res.headers);
      headers.delete('content-encoding'); // the body is already decoded
      headers.delete('content-length');
      await cache.put(abs(rel), new Response(buf, { status: res.status, statusText: res.statusText, headers }));
      return true;
    } catch {
      /* offline or cut: try again, then report it as failed */
    }
  }
  return false;
}

/** P2.4: counts what actually got into the cache, not what was attempted. A failed file stays missing and is
 *  fetched again by the next fill (the next 'warm' or the next install). */
async function fill(files, groups, limit) {
  const cache = await caches.open(CACHE);
  const todo = [];
  for (const [rel, f] of Object.entries(files)) if (groups.includes(f[2]) && !(await cache.match(abs(rel)))) todo.push(rel);
  let i = 0;
  let fetched = 0;
  const failed = [];
  const worker = async () => {
    while (i < todo.length) {
      await yieldToPage();
      if (i >= todo.length) break; // another worker took the last one while this one waited
      const rel = todo[i++];
      if (await fetchOne(cache, rel, files[rel][1])) fetched++;
      else failed.push(rel);
    }
  };
  await Promise.all(Array.from({ length: limit }, worker));
  return { attempted: todo.length, fetched, failed };
}

const PREV = './__tf-prev'; // marker in this version's cache: the version it replaced (kept for stale tabs)
const versionOf = (w) => (w && w.scriptURL ? new URL(w.scriptURL).searchParams.get('v') : null);

/** a file of an older version, for a tab that still runs it (its hashed chunk is gone from the server) */
async function fromOlder(key) {
  for (const name of await caches.keys()) {
    if (!name.startsWith('tf-') || name === CACHE) continue;
    const hit = await (await caches.open(name)).match(key);
    if (hit) return hit;
  }
  return null;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const files = await list();
      if (!Object.keys(files).length) throw new Error('precache.json missing');
      const cache = await caches.open(CACHE);
      // copy unchanged files from older versions' caches
      for (const key of await caches.keys()) {
        if (!key.startsWith('tf-') || key === CACHE) continue;
        const old = await caches.open(key);
        const oldList = await old.match(abs(LIST)).then((r) => (r ? r.json() : null)).catch(() => null);
        if (!oldList || !oldList.files) continue;
        for (const [rel, f] of Object.entries(files)) {
          const o = oldList.files[rel];
          if (!o || o[0] !== f[0] || (await cache.match(abs(rel)))) continue;
          const hit = await old.match(abs(rel));
          if (hit) await cache.put(abs(rel), hit);
        }
      }
      if (!(await cache.match(abs('./'))) && !(await fetchOne(cache, './'))) throw new Error('page');
      const shell = await fill(files, ['s'], 4);
      // P2.4: a shell file missing = this version cannot start offline. Reject the install: the browser drops this
      // worker, the old one keeps control with its whole cache (rollback), and the next visit tries again.
      if (shell.failed.length) throw new Error(`shell: ${shell.failed.length} missing`);
      const prev = versionOf(self.registration.active);
      if (prev && prev !== VERSION) await cache.put(abs(PREV), new Response(prev));
      // first install: take over now; an update waits for the page (see message 'skip')
      if (!self.registration.active) await self.skipWaiting();
    })().catch(async (e) => {
      listP = null;
      cacheP = null;
      await caches.delete(CACHE); // nothing half-made stays behind
      throw e;
    }),
  );
});

self.addEventListener('activate', (event) => {
  // P2.4: keep the version this one replaced — tabs still running it load their lazy chunks from it (see fromOlder);
  // anything older goes. Two versions at most.
  event.waitUntil(
    (async () => {
      const marker = await (await open()).match(abs(PREV));
      const keep = marker ? `tf-${await marker.text()}` : null;
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith('tf-') && k !== CACHE && k !== keep).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('message', (event) => {
  const type = event.data && event.data.type;
  if (type === 'skip') self.skipWaiting();
  // "Update" tapped: take the new page from the network (past the HTTP cache), then the page reloads into it
  else if (type === 'refresh') {
    event.waitUntil(
      fetch(abs('./'), { cache: 'no-cache', credentials: 'same-origin' })
        .then((res) => (res.ok ? open().then((c) => c.put(abs('./'), res)) : undefined))
        .catch(() => undefined)
        .then(() => event.source && event.source.postMessage({ type: 'refreshed' })),
    );
  }
  // the page's start scene is in: bring the rest of the world into the cache, two downloads at a time
  else if (type === 'warm') {
    event.waitUntil(
      list()
        .then((files) => fill(files, ['g'], 2))
        .then((r) => event.source && event.source.postMessage({ type: 'warmed', fetched: r.fetched, failed: r.failed.length, attempted: r.attempted }))
        .catch(() => undefined),
    );
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (NEVER.some((p) => url.pathname.includes(p))) return;
  if (/\/(version|precache)\.json$/.test(url.pathname)) return; // always the network: that is how updates are seen
  if (req.headers.has('range')) return; // media (Safari) wants 206 partial responses: leave them to the network

  if (req.mode === 'navigate') {
    pauseUntil = Date.now() + 15000;
    // the cached page at once (no network round trip: a warm start is instant and offline works); the network only
    // when there is none yet. A new deploy is found by the page through version.json and applied on "Update"
    // ('refresh' below) — never swapped under a running game.
    event.respondWith(
      open().then((c) =>
        c.match(abs('./')).then(
          (hit) =>
            hit ||
            fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }).then((res) => {
              if (res.ok) void c.put(abs('./'), res.clone());
              return res;
            }),
        ),
      ),
    );
    return;
  }

  // this version's cache first, fill on first use; an older version's copy only when the network cannot give it
  // (a stale tab's chunk that a deploy removed, or offline)
  const key = url.origin + url.pathname;
  event.respondWith(
    open().then((cache) =>
      cache.match(key).then(
        (hit) =>
          hit ||
          fetch(req).then(
            (res) => {
              if (res.ok && (res.type === 'basic' || res.type === 'default')) {
                void cache.put(key, res.clone());
                return res;
              }
              return fromOlder(key).then((old) => old || res);
            },
            (err) => fromOlder(key).then((old) => old || Promise.reject(err)),
          ),
      ),
    ),
  );
});
