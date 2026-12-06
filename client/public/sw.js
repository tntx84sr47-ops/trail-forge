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

async function fill(files, groups, limit) {
  const cache = await caches.open(CACHE);
  const todo = [];
  for (const [rel, f] of Object.entries(files)) if (groups.includes(f[2]) && !(await cache.match(abs(rel)))) todo.push(rel);
  let i = 0;
  const worker = async () => {
    while (i < todo.length) {
      await yieldToPage();
      const rel = todo[i++];
      try {
        const res = await fetch(abs(rel), { cache: 'no-cache' });
        if (res.ok) await cache.put(abs(rel), res);
      } catch {
        /* offline or gone: next visit */
      }
    }
  };
  await Promise.all(Array.from({ length: limit }, worker));
  return todo.length;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const files = await list();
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
      await cache.add(abs('./')).catch(() => undefined);
      await fill(files, ['s'], 4);
      // first install: take over now; an update waits for the page (see message 'skip')
      if (!self.registration.active) await self.skipWaiting();
    })().catch(() => undefined),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('tf-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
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
        .then((n) => event.source && event.source.postMessage({ type: 'warmed', fetched: n }))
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

  // this version's cache first (never another version's), fill on first use
  const key = url.origin + url.pathname;
  event.respondWith(
    open().then((cache) =>
      cache.match(key).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok && (res.type === 'basic' || res.type === 'default')) void cache.put(key, res.clone());
            return res;
          }),
      ),
    ),
  );
});
