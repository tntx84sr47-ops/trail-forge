/**
 * P2.4 (Claude-B): service worker cache completeness, failure/retry, rollback and stale tabs.
 * Runs client/public/sw.js in a node:vm with an in-memory CacheStorage and a scripted network — no browser, so it
 * runs in CI (root deps only). Set TF_SW=<path> to run the same checks against another sw.js (e.g. main's).
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import vm from 'node:vm';

const SW_PATH = resolve(process.env.TF_SW ?? 'client/public/sw.js');
const SRC = readFileSync(SW_PATH, 'utf8');
const SCOPE = 'https://x.test/trail-forge/game/';

type Net = Map<string, { status: number; body: string } | 'offline'>;

class FakeCache {
  m = new Map<string, Response>();
  private key(k: string | { url: string }) {
    const u = typeof k === 'string' ? k : k.url;
    return new URL(u, SCOPE).href;
  }
  async match(k: string | { url: string }) {
    const r = this.m.get(this.key(k));
    return r ? r.clone() : undefined;
  }
  async put(k: string | { url: string }, r: Response) {
    // like the real Cache: the body is consumed; store a readable copy
    const buf = await r.arrayBuffer();
    this.m.set(this.key(k), new Response(buf, { status: r.status, headers: r.headers }));
  }
  async add(k: string) {
    const r = await env.fetch(new URL(k, SCOPE).href);
    if (!r.ok) throw new TypeError('add: bad status');
    await this.put(k, r);
  }
  async addAll(ks: string[]) {
    const rs = await Promise.all(ks.map((k) => env.fetch(new URL(k, SCOPE).href)));
    if (rs.some((r) => !r.ok)) throw new TypeError('addAll: bad status');
    for (let i = 0; i < ks.length; i++) await this.put(ks[i], rs[i]);
  }
  async keys() {
    return [...this.m.keys()].map((url) => ({ url }));
  }
}

class FakeCaches {
  m = new Map<string, FakeCache>();
  async open(n: string) {
    if (!this.m.has(n)) this.m.set(n, new FakeCache());
    return this.m.get(n)!;
  }
  async keys() {
    return [...this.m.keys()];
  }
  async delete(n: string) {
    return this.m.delete(n);
  }
  async has(n: string) {
    return this.m.has(n);
  }
  async match(k: string | { url: string }) {
    for (const c of this.m.values()) {
      const r = await c.match(k);
      if (r) return r;
    }
    return undefined;
  }
}

/** one shared "origin": the CacheStorage and the network survive worker versions, like in a browser */
let env: { caches: FakeCaches; net: Net; fetch: (u: string) => Promise<Response>; log: string[] };
function newOrigin() {
  const net: Net = new Map();
  const log: string[] = [];
  env = {
    caches: new FakeCaches(),
    net,
    log,
    fetch: async (u: string) => {
      const url = new URL(u, SCOPE).href.split('?')[0];
      log.push(url);
      const e = net.get(url);
      if (e === 'offline') throw new TypeError('Failed to fetch');
      if (!e) return new Response('nf', { status: 404 });
      return new Response(e.body, { status: e.status });
    },
  };
}

function deploy(sha: string, files: Record<string, string>, groups: Record<string, string> = {}) {
  const list: Record<string, [string, number, string]> = {};
  for (const [rel, body] of Object.entries(files)) {
    if (rel === './') continue;
    list[rel] = [`h-${body}`.slice(0, 12), Buffer.byteLength(body), groups[rel] ?? 's'];
  }
  // a deploy replaces the whole site (GitHub Pages): old hashed files are gone
  env.net.clear();
  for (const [rel, body] of Object.entries(files)) env.net.set(new URL(rel, SCOPE).href, { status: 200, body });
  env.net.set(new URL('precache.json', SCOPE).href, { status: 200, body: JSON.stringify({ files: list }) });
  env.net.set(new URL('version.json', SCOPE).href, { status: 200, body: JSON.stringify({ sha }) });
}

interface Worker {
  sha: string;
  cache: string;
  on: Record<string, (e: unknown) => void>;
  skipped: boolean;
  reg: { scope: string; active: unknown };
}

function boot(sha: string, active: Worker | null): Worker {
  const on: Record<string, (e: unknown) => void> = {};
  const w: Worker = { sha, cache: `tf-${sha}`, on, skipped: false, reg: { scope: SCOPE, active: active ? { scriptURL: `${SCOPE}sw.js?v=${active.sha}` } : null } };
  const self = {
    location: { href: `${SCOPE}sw.js?v=${sha}`, origin: new URL(SCOPE).origin },
    registration: w.reg,
    addEventListener: (t: string, f: (e: unknown) => void) => (on[t] = f),
    skipWaiting: async () => void (w.skipped = true),
    clients: { claim: async () => undefined },
  };
  const ctx = vm.createContext({
    self,
    caches: env.caches,
    fetch: (u: string | { url: string }) => env.fetch(typeof u === 'string' ? u : u.url),
    Response,
    Headers,
    URL,
    setTimeout,
    Promise,
    console,
  });
  vm.runInContext(SRC, ctx, { filename: SW_PATH });
  return w;
}

async function lifecycle(w: Worker, ev: 'install' | 'activate'): Promise<'ok' | 'rejected'> {
  const ps: Promise<unknown>[] = [];
  w.on[ev]?.({ waitUntil: (p: Promise<unknown>) => ps.push(p) });
  try {
    await Promise.all(ps);
    return 'ok';
  } catch {
    return 'rejected';
  }
}

async function message(w: Worker, data: unknown) {
  const got: unknown[] = [];
  const ps: Promise<unknown>[] = [];
  w.on.message?.({ data, source: { postMessage: (m: unknown) => got.push(m) }, waitUntil: (p: Promise<unknown>) => ps.push(p) });
  await Promise.all(ps);
  return got;
}

async function get(w: Worker, rel: string, mode = 'no-cors'): Promise<Response | null> {
  let p: Promise<Response> | null = null;
  const url = new URL(rel, SCOPE).href;
  w.on.fetch({ request: { url, method: 'GET', mode, headers: new Headers() }, respondWith: (r: Promise<Response>) => (p = r) });
  if (!p) throw new Error(`worker did not intercept ${rel}`); // every case here must go through the worker
  return (p as Promise<Response>).catch(() => null);
}

const V1 = { './': 'page1', 'assets/a-111.js': 'js1', 'assets/lazy-111.js': 'lazy1', 'icon-192.png': 'png', 'manifest.webmanifest': 'mf' };
const V2 = { './': 'page2', 'assets/a-222.js': 'js2', 'assets/lazy-222.js': 'lazy2', 'icon-192.png': 'png', 'manifest.webmanifest': 'mf' };

async function installed(sha: string, files: Record<string, string>, active: Worker | null, groups?: Record<string, string>) {
  deploy(sha, files, groups);
  const w = boot(sha, active);
  const r = await lifecycle(w, 'install');
  return { w, r };
}

describe(`P2.4 service worker cache (${SW_PATH.replace(/.*trail-forge\//, '')})`, () => {
  it('first install: every shell file is in the cache, counted by success', async () => {
    newOrigin();
    const { w, r } = await installed('v1', V1, null);
    expect(r).toBe('ok');
    await lifecycle(w, 'activate');
    const c = await env.caches.open('tf-v1');
    for (const rel of Object.keys(V1)) expect(await c.match(rel), rel).toBeTruthy();
  });

  it('update with a 503 on a shell file: the new worker does not install, the old cache stays whole (rollback)', async () => {
    newOrigin();
    const { w: w1 } = await installed('v1', V1, null);
    await lifecycle(w1, 'activate');
    deploy('v2', V2);
    env.net.set(new URL('assets/a-222.js', SCOPE).href, { status: 503, body: 'busy' });
    const w2 = boot('v2', w1);
    expect(await lifecycle(w2, 'install')).toBe('rejected');
    // the browser discards a worker whose install rejected: v1 keeps control with all of its files
    const c1 = await env.caches.open('tf-v1');
    for (const rel of Object.keys(V1)) expect(await c1.match(rel), rel).toBeTruthy();
    // and nothing half-made is left behind for v2
    expect(await env.caches.has('tf-v2')).toBe(false);
  });

  it('first install with a network drop: install rejects instead of taking over with half a shell', async () => {
    newOrigin();
    deploy('v1', V1);
    env.net.set(new URL('icon-192.png', SCOPE).href, 'offline');
    const w = boot('v1', null);
    expect(await lifecycle(w, 'install')).toBe('rejected');
    expect(w.skipped).toBe(false);
  });

  it('a truncated body (length differs from precache.json) is not cached as complete', async () => {
    newOrigin();
    deploy('v1', V1);
    env.net.set(new URL('assets/a-111.js', SCOPE).href, { status: 200, body: 'js' }); // listed as 3 bytes
    const w = boot('v1', null);
    expect(await lifecycle(w, 'install')).toBe('rejected');
    const c = await env.caches.open('tf-v1');
    expect(await c.match('assets/a-111.js')).toBeFalsy();
  });

  it('warm reports successes and failures, and a failed file is retried on the next warm', async () => {
    newOrigin();
    const groups = { 'assets/lazy-111.js': 'g' };
    const { w } = await installed('v1', V1, null, groups);
    await lifecycle(w, 'activate');
    w.reg.active = { scriptURL: `${SCOPE}sw.js?v=v1` };
    env.net.set(new URL('assets/lazy-111.js', SCOPE).href, { status: 503, body: 'busy' });
    const [m1] = (await message(w, { type: 'warm' })) as { fetched: number; failed?: number }[];
    expect(m1.fetched).toBe(0);
    expect(m1.failed).toBe(1);
    env.net.set(new URL('assets/lazy-111.js', SCOPE).href, { status: 200, body: 'lazy1' });
    const [m2] = (await message(w, { type: 'warm' })) as { fetched: number; failed?: number }[];
    expect(m2.fetched).toBe(1);
    expect(m2.failed).toBe(0);
  });

  it('a 503 page on navigation never replaces the cached shell', async () => {
    newOrigin();
    const { w } = await installed('v1', V1, null);
    await lifecycle(w, 'activate');
    env.net.set(new URL('./', SCOPE).href, { status: 503, body: 'maintenance' });
    await get(w, './', 'navigate');
    await new Promise((r) => setTimeout(r, 0));
    const shell = await (await env.caches.open('tf-v1')).match('./');
    expect(await shell!.text()).toBe('page1');
  });

  it('stale tab: after v2 takes over, a v1 tab can still load its lazy chunk (gone from the server)', async () => {
    newOrigin();
    const { w: w1 } = await installed('v1', { ...V1 }, null, { 'assets/lazy-111.js': 'g' });
    await lifecycle(w1, 'activate');
    w1.reg.active = { scriptURL: `${SCOPE}sw.js?v=v1` };
    await message(w1, { type: 'warm' }); // the v1 tab cached its world
    const { w: w2, r } = await installed('v2', V2, w1, { 'assets/lazy-222.js': 'g' });
    expect(r).toBe('ok');
    await lifecycle(w2, 'activate'); // "Update" tapped in another tab: v2 controls every tab now
    const res = await get(w2, 'assets/lazy-111.js'); // the still-open v1 tab imports its old chunk
    expect(res?.status).toBe(200);
    expect(await res!.text()).toBe('lazy1');
  });

  it('old versions are pruned: at most the current and the previous cache are kept', async () => {
    newOrigin();
    let prev: Worker | null = null;
    for (const [sha, files] of [['v1', V1], ['v2', V2], ['v3', { ...V2, './': 'page3' }]] as const) {
      const { w } = await installed(sha, files, prev);
      await lifecycle(w, 'activate');
      prev = w;
    }
    const names = (await env.caches.keys()).filter((k) => k.startsWith('tf-')).sort();
    expect(names).toEqual(['tf-v2', 'tf-v3']);
  });

  it('an update downloads only changed files (unchanged ones are copied from the previous cache)', async () => {
    newOrigin();
    const { w: w1 } = await installed('v1', V1, null);
    await lifecycle(w1, 'activate');
    env.log.length = 0;
    const { r } = await installed('v2', V2, w1);
    expect(r).toBe('ok');
    const fetched = env.log.map((u) => u.replace(SCOPE, ''));
    expect(fetched).not.toContain('icon-192.png');
    expect(fetched).not.toContain('manifest.webmanifest');
    expect(fetched).toContain('assets/a-222.js');
  });
});
